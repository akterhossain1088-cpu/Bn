import zlib
import re
import json

filename = "public/assets/aistudio/_______________________-_________________________07f3bf7c.pdf"
with open(filename, "rb") as f:
    data = f.read()

print("File size:", len(data))

# Extract FlateDecode streams
stream_re = re.compile(rb"stream\r?\n(.*?)\r?\nendstream", re.DOTALL)
streams = []
for m in stream_re.finditer(data):
    raw = m.group(1)
    try:
        decompressed = zlib.decompress(raw)
        streams.append(decompressed)
    except Exception:
        try:
            decompressed = zlib.decompress(raw, -15)
            streams.append(decompressed)
        except Exception:
            pass

print("Successfully decompressed streams:", len(streams))

# Parse CMaps
cmap_char_re = re.compile(r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>")
cmap_range_re = re.compile(r"<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>")

c2u = {}
for s in streams:
    s_str = s.decode("latin1", errors="ignore")
    if "beginbfchar" in s_str or "beginbfrange" in s_str:
        for m in cmap_char_re.finditer(s_str):
            src = int(m.group(1), 16)
            dst_hex = m.group(2)
            try:
                dst = bytes.fromhex(dst_hex).decode("utf-16be")
                c2u[src] = dst
            except Exception:
                pass
        for m in cmap_range_re.finditer(s_str):
            start = int(m.group(1), 16)
            end = int(m.group(2), 16)
            dst_start = int(m.group(3), 16)
            for code in range(start, end + 1):
                try:
                    c2u[code] = chr(dst_start + (code - start))
                except Exception:
                    pass

print("Total CMap mappings:", len(c2u))

# Extract all text from content streams
hex_token_re = re.compile(r"<([0-9a-fA-F]+)>")
text_lines = []

for s in streams:
    s_str = s.decode("latin1", errors="ignore")
    if "BT" in s_str and "ET" in s_str:
        for line in s_str.split("\n"):
            if "Tj" in line or "TJ" in line:
                # Decode hex tokens
                out = ""
                for hm in hex_token_re.finditer(line):
                    h = hm.group(1)
                    for j in range(0, len(h), 4):
                        code = int(h[j:j+4], 16)
                        out += c2u.get(code, "?")
                # Also ascii in parens
                for pm in re.finditer(r"\((.*?)\)", line):
                    out += pm.group(1)
                if out.strip():
                    text_lines.append(out.strip())

with open("pdf_lines.txt", "w", encoding="utf-8") as f:
    f.write("\n".join(text_lines))

print("Total lines extracted:", len(text_lines))
print("\nFirst 40 lines:")
for l in text_lines[:40]:
    print(l)
