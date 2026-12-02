<?php

declare(strict_types=1);

namespace DoleLeilao\Shared\Infrastructure\Media;

use DoleLeilao\Shared\Domain\InvalidUpload;

/**
 * Reprocessa imagens enviadas (specs/04 segurança): confere o tipo real pelos bytes, reduz ao tamanho
 * máximo e regrava em WebP. A regravação descarta EXIF/GPS e qualquer conteúdo escondido no arquivo.
 */
final class ImageProcessor
{
    private const array ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

    private const int MAX_PIXELS = 40_000_000; // evita "bombas" de descompressão

    /**
     * Vários tamanhos de uma vez (fotos de produto, RF-C02). Cada tamanho sai em WebP e, se pedido, AVIF.
     *
     * @param  array<string, array{width: int, avif: bool}>  $sizes
     * @return array<string, array{webp: string, avif: string|null, width: int, height: int}>
     */
    public function variants(string $path, array $sizes, string $field): array
    {
        $source = $this->load($path, $field);
        $out = [];
        foreach ($sizes as $name => $spec) {
            $image = $this->resize($source, $spec['width'], $spec['width'] * 4);
            $out[$name] = [
                'webp' => $this->encode($image, 'webp', 80),
                'avif' => $spec['avif'] && function_exists('imageavif') ? $this->encode($image, 'avif', 55) : null,
                'width' => imagesx($image),
                'height' => imagesy($image),
            ];
        }

        return $out;
    }

    public function toWebp(string $path, int $maxWidth, int $maxHeight, string $field, int $quality = 82): ProcessedImage
    {
        $target = $this->resize($this->load($path, $field), $maxWidth, $maxHeight);

        return new ProcessedImage($this->encode($target, 'webp', $quality), imagesx($target), imagesy($target));
    }

    /**
     * Regrava em PNG, com a transparência, uma imagem que nós mesmos já gravamos (ex.: a logo em WebP),
     * para quem não lê WebP (o gerador da prévia do link no site). Null se os bytes não forem imagem.
     */
    public function toPng(string $contents): ?string
    {
        $image = @imagecreatefromstring($contents);
        if ($image === false) {
            return null;
        }
        imagealphablending($image, false);
        imagesavealpha($image, true);

        ob_start();
        imagepng($image, null, 9);

        return (string) ob_get_clean();
    }

    /**
     * Prévia de link (WhatsApp, redes): a imagem inteira, centralizada num quadro do tamanho pedido com o fundo
     * em hexadecimal (ex.: "F7F4EE"), em JPEG. Foto em JPEG fica leve; o WhatsApp costuma descartar prévias
     * acima de ~300 KB. Null se os bytes não forem imagem.
     *
     * @param  int<1, max>  $width
     * @param  int<1, max>  $height
     */
    public function shareCard(string $contents, int $width, int $height, string $background): ?string
    {
        $source = @imagecreatefromstring($contents);
        $canvas = imagecreatetruecolor($width, $height);
        if ($source === false || $canvas === false) {
            return null;
        }
        $color = imagecolorallocate($canvas, self::channel($background, 0), self::channel($background, 2), self::channel($background, 4));
        imagefill($canvas, 0, 0, (int) $color);

        [$w, $h] = [imagesx($source), imagesy($source)];
        $scale = min($width / $w, $height / $h);
        [$tw, $th] = [max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))];
        imagealphablending($canvas, true); // foto com transparência pousa sobre o fundo
        imagecopyresampled($canvas, $source, intdiv($width - $tw, 2), intdiv($height - $th, 2), 0, 0, $tw, $th, $w, $h);

        ob_start();
        imagejpeg($canvas, null, 82);

        return (string) ob_get_clean();
    }

    /**
     * Um canal (vermelho, verde ou azul) de uma cor em hexadecimal; o que não for hexadecimal vira 0.
     *
     * @return int<0, 255>
     */
    private static function channel(string $hex, int $at): int
    {
        return max(0, min(255, intval(substr($hex, $at, 2), 16)));
    }

    private function load(string $path, string $field): \GdImage
    {
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($path);
        if (! in_array($mime, self::ACCEPTED, true)) {
            throw new InvalidUpload($field, 'Envie uma imagem JPG, PNG ou WebP.');
        }

        $size = @getimagesize($path);
        if ($size === false || $size[0] < 1 || $size[1] < 1 || $size[0] * $size[1] > self::MAX_PIXELS) {
            throw new InvalidUpload($field, 'Não conseguimos ler esta imagem. Tente outro arquivo.');
        }

        $bytes = file_get_contents($path);
        $source = $bytes === false ? false : @imagecreatefromstring($bytes);
        if ($source === false) {
            throw new InvalidUpload($field, 'Não conseguimos ler esta imagem. Tente outro arquivo.');
        }

        return $source;
    }

    private function resize(\GdImage $source, int $maxWidth, int $maxHeight): \GdImage
    {
        [$width, $height] = [imagesx($source), imagesy($source)];
        $scale = min(1, $maxWidth / $width, $maxHeight / $height);
        $targetWidth = max(1, (int) round($width * $scale));
        $targetHeight = max(1, (int) round($height * $scale));

        $target = imagecreatetruecolor($targetWidth, $targetHeight);
        if ($target === false) {
            throw new \RuntimeException('GD: não foi possível criar a imagem.');
        }
        imagealphablending($target, false);
        imagesavealpha($target, true);
        imagefill($target, 0, 0, (int) imagecolorallocatealpha($target, 0, 0, 0, 127));
        imagecopyresampled($target, $source, 0, 0, 0, 0, $targetWidth, $targetHeight, $width, $height);

        return $target;
    }

    private function encode(\GdImage $image, string $format, int $quality): string
    {
        ob_start();
        $format === 'avif' ? imageavif($image, null, $quality, 6) : imagewebp($image, null, $quality);

        return (string) ob_get_clean();
    }
}
