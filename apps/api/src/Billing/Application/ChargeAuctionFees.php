<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\FeeChargeRepository;
use DoleLeilao\Billing\Application\Port\FeeTierRepository;
use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Application\Port\PaymentQueue;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Application\Port\SoldItems;
use DoleLeilao\Billing\Domain\ChargeLine;
use DoleLeilao\Billing\Domain\FeeCharge;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Lote encerrado → débito da taxa no cartão do leiloeiro (D-47, D-54): cada item arrematado paga a
 * alíquota da faixa vigente na hora do arremate, e o lote gera um débito com a soma. O débito vira
 * uma cobrança no gateway (D-77), feita na fila depois de gravar. Pode rodar de novo sem duplicar
 * (um débito por lote). O patrocínio não entra aqui: é cobrado quando é escolhido (D-73).
 * Leiloeiro isento na hora da cobrança (D-83) não gera débito.
 */
final readonly class ChargeAuctionFees
{
    public function __construct(
        private SoldItems $sold,
        private FeeTierRepository $tiers,
        private FeeChargeRepository $charges,
        private PaymentCardRepository $cards,
        private PaymentRepository $payments,
        private PaymentQueue $queue,
        private FeeExemptions $exemptions,
        private TransactionManager $tx,
        private Clock $clock,
    ) {}

    public function handle(int $auctionId): void
    {
        $this->tx->run(function () use ($auctionId): void {
            if ($this->charges->existsForAuction($auctionId)) {
                return;
            }
            $auction = $this->sold->ofAuction($auctionId);
            if ($auction === null || $this->exemptions->isExempt($auction->auctioneerId)) {
                return;
            }

            $schedule = $this->tiers->schedule();
            $lines = [];
            foreach ($auction->items as $item) {
                $fee = $schedule->feeFor($item->amount, $item->awardedAt);
                if ($fee !== null) {
                    $lines[] = new ChargeLine($item->awardId, $item->title, $fee);
                }
            }

            $charge = FeeCharge::forAuction($auction->auctionId, $auction->auctioneerId, $auction->name, $auction->feePayer, $lines, $this->cards->findFor($auction->auctioneerId), $this->clock->now());
            if ($charge === null) {
                return;
            }
            $feeChargeId = $this->charges->create($charge);
            $count = count($charge->lines);
            $payment = Payment::forFeeCharge(
                $this->payments->nextPublicId(),
                $charge->auctioneerId,
                $feeChargeId,
                $charge->auctionId,
                $charge->auctionName,
                $count === 1 ? 'Taxa de 1 item vendido' : "Taxa de {$count} itens vendidos",
                $charge->total(),
                $this->clock->now(),
            );
            $this->payments->save($payment);
            $this->queue->collect($payment->publicId);
        });
    }
}
