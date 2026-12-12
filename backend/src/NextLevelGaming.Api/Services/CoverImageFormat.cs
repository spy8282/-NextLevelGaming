using System.Buffers.Binary;

namespace NextLevelGaming.Api.Services;

internal static class CoverImageFormat
{
    internal static string? Detect(ReadOnlySpan<byte> image)
    {
        if (image.Length < 12) return null;
        if (image.StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }) && IsPng(image)) return "image/png";
        if (image[0] == 0xff && image[1] == 0xd8 && IsJpeg(image)) return "image/jpeg";
        if (image.Length >= 20 && image[..4].SequenceEqual("RIFF"u8) && image.Slice(8, 4).SequenceEqual("WEBP"u8) &&
            BinaryPrimitives.ReadUInt32LittleEndian(image[4..]) == image.Length - 8 && IsWebP(image)) return "image/webp";
        return null;
    }

    private static bool IsPng(ReadOnlySpan<byte> image)
    {
        if (image.Length < 45 || BinaryPrimitives.ReadUInt32BigEndian(image[8..]) != 13 || !image.Slice(12, 4).SequenceEqual("IHDR"u8) ||
            !ValidSize(BinaryPrimitives.ReadUInt32BigEndian(image[16..]), BinaryPrimitives.ReadUInt32BigEndian(image[20..]))) return false;
        var hasData = false;
        for (var offset = 8; offset <= image.Length - 12;)
        {
            var length = BinaryPrimitives.ReadUInt32BigEndian(image[offset..]);
            if (length > image.Length - offset - 12) return false;
            var type = image.Slice(offset + 4, 4);
            offset += 12 + (int)length;
            if (type.SequenceEqual("IDAT"u8) && length > 0) hasData = true;
            if (type.SequenceEqual("IEND"u8)) return length == 0 && offset == image.Length && hasData;
        }
        return false;
    }

    private static bool IsJpeg(ReadOnlySpan<byte> image)
    {
        if (image[^2] != 0xff || image[^1] != 0xd9) return false;
        var hasFrame = false;
        for (var offset = 2; offset <= image.Length - 4;)
        {
            if (image[offset++] != 0xff) return false;
            while (offset < image.Length && image[offset] == 0xff) offset++;
            if (offset > image.Length - 3) return false;
            var marker = image[offset++];
            var length = BinaryPrimitives.ReadUInt16BigEndian(image[offset..]);
            if (length < 2 || length > image.Length - offset) return false;
            if (marker is 0xc0 or 0xc1 or 0xc2)
            {
                if (length < 8 || !ValidSize(BinaryPrimitives.ReadUInt16BigEndian(image[(offset + 3)..]), BinaryPrimitives.ReadUInt16BigEndian(image[(offset + 5)..]))) return false;
                hasFrame = true;
            }
            if (marker == 0xda) return hasFrame && offset + length < image.Length - 2;
            offset += length;
        }
        return false;
    }

    private static bool IsWebP(ReadOnlySpan<byte> image)
    {
        var hasFrame = false;
        var offset = 12;
        while (offset <= image.Length - 8)
        {
            var type = image.Slice(offset, 4);
            var length = BinaryPrimitives.ReadUInt32LittleEndian(image[(offset + 4)..]);
            if (length > image.Length - offset - 8) return false;
            var frame = image.Slice(offset + 8, (int)length);
            if (type.SequenceEqual("VP8 "u8))
            {
                if (frame.Length < 10 || !frame.Slice(3, 3).SequenceEqual(new byte[] { 0x9d, 0x01, 0x2a }) ||
                    !ValidSize((uint)(BinaryPrimitives.ReadUInt16LittleEndian(frame[6..]) & 0x3fff), (uint)(BinaryPrimitives.ReadUInt16LittleEndian(frame[8..]) & 0x3fff))) return false;
                hasFrame = true;
            }
            if (type.SequenceEqual("VP8L"u8))
            {
                if (frame.Length < 5 || frame[0] != 0x2f) return false;
                var dimensions = BinaryPrimitives.ReadUInt32LittleEndian(frame[1..]);
                if (!ValidSize((dimensions & 0x3fff) + 1, ((dimensions >> 14) & 0x3fff) + 1)) return false;
                hasFrame = true;
            }
            if (type.SequenceEqual("VP8X"u8) && (frame.Length != 10 || !ValidSize(
                    1u + frame[4] + ((uint)frame[5] << 8) + ((uint)frame[6] << 16),
                    1u + frame[7] + ((uint)frame[8] << 8) + ((uint)frame[9] << 16)))) return false;
            offset += 8 + (int)length + (int)(length & 1);
        }
        return hasFrame && offset == image.Length;
    }

    private static bool ValidSize(uint width, uint height) => width is > 0 and <= 4096 && height is > 0 and <= 4096;
}
