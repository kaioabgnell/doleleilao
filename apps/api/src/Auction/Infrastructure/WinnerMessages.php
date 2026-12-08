<?php

declare(strict_types=1);

namespace DoleLeilao\Auction\Infrastructure;

use DoleLeilao\Auction\Domain\InvalidAuction;
use DoleLeilao\Auction\Domain\WinnerMessageTemplate;
use DoleLeilao\Auction\Infrastructure\Eloquent\AwardRecord;
use DoleLeilao\Auction\Infrastructure\Eloquent\WinnerMessageRecord;
use DoleLeilao\Billing\Application\QuoteBidderFee;
use DoleLeilao\Notification\Application\SendNotification;
use DoleLeilao\Notification\Domain\Notification;
use DoleLeilao\Notification\Domain\Recipient;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Shared\Domain\Money;
use DoleLeilao\Shared\Domain\Phone;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Support\Facades\DB;

/**
 * Mensagem ao vencedor (RF-G05, D-25): modelo editável da loja, envio por e-mail + "Minha conta" +
 * sino, e o link do WhatsApp com o texto pronto (sem API paga: abre no aparelho do leiloeiro).
 */
final readonly class WinnerMessages
{
    public const array CHANNELS = ['email', 'whatsapp'];

    public function __construct(private SendNotification $send, private Clock $clock, private QuoteBidderFee $fees) {}

    public function template(int $auctioneerId): WinnerMessageTemplate
    {
        $text = DB::table('storefront_settings')->where('auctioneer_id', $auctioneerId)->value('winner_message_template');

        return is_string($text) && $text !== '' ? WinnerMessageTemplate::from($text) : WinnerMessageTemplate::default();
    }

    public function saveTemplate(int $auctioneerId, ?string $text): WinnerMessageTemplate
    {
        $template = $text === null ? WinnerMessageTemplate::default() : WinnerMessageTemplate::from($text);
        DB::table('storefront_settings')->where('auctioneer_id', $auctioneerId)
            ->update(['winner_message_template' => $text === null ? null : $template->text]);

        return $template;
    }

    /** @return array<string, string> os campos do modelo preenchidos com esta arrematação */
    public function values(AwardRecord $award): array
    {
        $award->loadMissing(['bidder', 'item.auction']);
        $store = DB::table('auctioneers')->join('storefront_settings', 'storefront_settings.auctioneer_id', '=', 'auctioneers.id')
            ->where('auctioneers.id', $award->auctioneer_id)->first(['auctioneers.display_name', 'storefront_settings.contact_whatsapp']);
        $phone = $store === null ? null : $store->contact_whatsapp;
        $whatsapp = is_string($phone) ? Phone::fromString($phone)->formatted() : '';

        return [
            'nome' => $award->bidder->name,
            'apelido' => $award->bidder->nickname,
            'item' => $award->item->title,
            'valor' => $this->amountWithFee($award),
            'leilao' => $award->item->auction->name,
            'data' => $award->awarded_at->setTimezone('America/Sao_Paulo')->format('d/m/Y'),
            'loja' => $store === null ? '' : Scalar::string($store->display_name),
            'whatsapp' => $whatsapp,
        ];
    }

    /**
     * {valor}: o arremate e, quando o lote repassa a taxa (D-59), a taxa e o total a pagar
     * ("R$ 3.100,00 + taxa de 2,5% (R$ 77,50), total de R$ 3.177,50").
     */
    private function amountWithFee(AwardRecord $award): string
    {
        $amount = Money::fromCents($award->amount);
        $fee = $this->fees->forAward(QuoteBidderFee::payerOf($award->item->auction->settings), $amount, $award->awarded_at->toDateTimeImmutable(), $award->item->auction->auctioneer_id);
        if ($fee === null) {
            return $amount->format();
        }

        return sprintf('%s + taxa de %s (%s), total de %s', $amount->format(), self::percent($fee->rateBps), $fee->fee->format(), Money::fromCents($award->amount + $fee->fee->cents)->format());
    }

    /** 250 → "2,5%", 500 → "5%". */
    private static function percent(int $rateBps): string
    {
        return rtrim(rtrim(number_format($rateBps / 100, 2, ',', ''), '0'), ',').'%';
    }

    public function draft(AwardRecord $award): string
    {
        return $this->template($award->auctioneer_id)->render($this->values($award));
    }

    /**
     * @param  list<string>  $channels
     * @return array{message: WinnerMessageRecord, whatsapp_url: string}
     */
    public function send(AwardRecord $award, string $body, array $channels, ?int $auctioneerUserId): array
    {
        $body = trim(str_replace(["\r\n", "\r"], "\n", $body));
        if ($body === '' || mb_strlen($body) > WinnerMessageTemplate::MAX) {
            throw new InvalidAuction('body', $body === '' ? 'Escreva a mensagem.' : 'A mensagem pode ter até '.WinnerMessageTemplate::MAX.' caracteres.');
        }
        $channels = array_values(array_intersect(self::CHANNELS, $channels));
        if ($channels === []) {
            throw new InvalidAuction('channels', 'Escolha como enviar: e-mail ou WhatsApp.');
        }

        $award->loadMissing(['bidder.auctioneer', 'item']);
        $message = WinnerMessageRecord::query()->create([
            'auctioneer_id' => $award->auctioneer_id,
            'award_id' => $award->id,
            'auctioneer_user_id' => $auctioneerUserId,
            'body' => $body,
            'channels' => $channels,
            'sent_at' => $this->clock->now(),
        ]);

        $bidder = $award->bidder;
        $storeName = $bidder->auctioneer->display_name;
        if (in_array('email', $channels, true)) {
            $bidder->notify(new WinnerMessageMail($bidder->auctioneer->slug, $storeName, $award->item->title, $body));
        }
        // Sempre aparece no sino e em "Minha conta", mesmo quando o leiloeiro usou só o WhatsApp.
        $this->send->handle(Notification::winnerMessage(
            Recipient::bidder($bidder->id, $award->auctioneer_id),
            $storeName,
            $award->item->title,
            "/{$bidder->auctioneer->slug}/minha-conta/arrematacoes",
            $message->public_id,
        ));

        return ['message' => $message, 'whatsapp_url' => self::whatsappUrl($bidder->phone, $body)];
    }

    /** https://wa.me/55{DDD+número}?text=… (D-25). */
    public static function whatsappUrl(string $phone, string $text): string
    {
        return 'https://wa.me/55'.preg_replace('/\D/', '', $phone).'?text='.rawurlencode($text);
    }
}
