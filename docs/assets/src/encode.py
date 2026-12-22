"""The Pillow steps of make.cjs: `still in out`, `crop in out x y w h width height ground`, `hero list.json out`."""
import io
import json
import os
import struct
import sys

from PIL import Image, ImageChops

STILL_LIMIT = 158_000
HERO_LIMIT = 1_300_000


def still(source, out):
    image = Image.open(source).convert('RGBA')
    # The frame of a framed image is one pixel taller than the old file (622.5 CSS px): cut it.
    if image.size == (2000, 1246):
        image = image.crop((0, 0, 2000, 1245))
    if image.size == (2000, 476):
        image = image.crop((0, 0, 2000, 475))
    for quality in (88, 84, 80, 74, 68, 60):
        data = io.BytesIO()
        image.save(data, 'WEBP', quality=quality, method=6, alpha_quality=90)
        if data.tell() <= STILL_LIMIT:
            break
    with open(out, 'wb') as file:
        file.write(data.getvalue())
    print(os.path.basename(out), image.size, data.tell(), 'q', quality)


def crop(source, out, x, y, w, h, width, height, ground):
    image = Image.open(source).convert('RGB')
    x, y, w, h = map(float, (x, y, w, h))
    canvas = Image.new('RGB', (round(x + w) + 1, round(y + h) + 1), ground)
    canvas.paste(image, (0, 0))
    canvas.resize((int(width), int(height)), Image.LANCZOS, box=(x, y, x + w, y + h)).save(out)


def hero(listing, out):
    with open(listing) as file:
        spec = json.load(file)
    frames = [Image.open(name).convert('RGB') for name in spec['frames']]
    for fade in spec['fades']:
        before = frames[fade['at'] - 1]
        for i in range(fade['over']):
            k = fade['at'] + i
            frames[k] = Image.blend(before, frames[k], (i + 1) / (fade['over'] + 1))
    last = frames[-1]
    for i in range(spec['loop']):
        frames.append(Image.blend(last, frames[0], (i + 1) / (spec['loop'] + 1)))
    # A frame identical to the one before only lengthens it.
    kept, durations = [frames[0]], [100]
    for frame in frames[1:]:
        if frame.tobytes() == kept[-1].tobytes():
            durations[-1] += 100
        else:
            kept.append(frame)
            durations.append(100)
    for quality in (82, 76, 70, 64, 56):
        data = animate(kept, durations, quality)
        if len(data) <= HERO_LIMIT:
            break
    with open(out, 'wb') as file:
        file.write(data)
    print(os.path.basename(out), kept[0].size, len(kept), 'frames', sum(durations), 'ms', len(data), 'q', quality)


def chunk(tag, payload):
    return tag + struct.pack('<I', len(payload)) + payload + b'\0' * (len(payload) & 1)


def u24(value):
    return struct.pack('<I', value)[:3]


def animate(frames, durations, quality):
    """An animated WebP where each frame holds the rectangle that changed since the one before.

    Pillow's own animation writer (libwebp's) also leaves out blocks that changed only a little, so a cross-fade left
    patches of the previous beat behind. Here every pixel that differs in the sources is written again.
    """
    width, height = frames[0].size
    body = chunk(b'VP8X', bytes([0x02, 0, 0, 0]) + u24(width - 1) + u24(height - 1))
    body += chunk(b'ANIM', struct.pack('<IH', 0, 0))
    previous = None
    for frame, duration in zip(frames, durations):
        box = ImageChops.difference(frame, previous).getbbox() if previous else (0, 0, width, height)
        # Offsets are stored halved, so they must be even.
        x, y = box[0] & ~1, box[1] & ~1
        part = frame.crop((x, y, box[2], box[3]))
        encoded = io.BytesIO()
        part.save(encoded, 'WEBP', quality=quality, method=4)
        # Past the 12 bytes of RIFF header: the picture chunk. Flags 0x02: do not blend, do not dispose.
        header = u24(x // 2) + u24(y // 2) + u24(part.width - 1) + u24(part.height - 1) + u24(duration) + b'\x02'
        body += chunk(b'ANMF', header + encoded.getvalue()[12:])
        previous = frame
    return b'RIFF' + struct.pack('<I', len(body) + 4) + b'WEBP' + body


{'still': still, 'crop': crop, 'hero': hero}[sys.argv[1]](*sys.argv[2:])
