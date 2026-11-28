const fs = require('fs');
const zlib = require('zlib');

const buf = fs.readFileSync('public/assets/aistudio/_______________________-_________________________07f3bf7c.pdf');

let pos = 0;
const streams = [];

while (pos < buf.length) {
  const streamMarker = buf.indexOf(Buffer.from('stream'), pos);
  if (streamMarker === -1) break;

  let dataStart = streamMarker + 6;
  if (buf[dataStart] === 0x0d && buf[dataStart + 1] === 0x0a) {
    dataStart += 2;
  } else if (buf[dataStart] === 0x0a || buf[dataStart] === 0x0d) {
    dataStart += 1;
  }

  const endstreamMarker = buf.indexOf(Buffer.from('endstream'), dataStart);
  if (endstreamMarker === -1) break;

  let dataEnd = endstreamMarker;
  if (buf[dataEnd - 1] === 0x0a && buf[dataEnd - 2] === 0x0d) {
    dataEnd -= 2;
  } else if (buf[dataEnd - 1] === 0x0a || buf[dataEnd - 1] === 0x0d) {
    dataEnd -= 1;
  }

  const rawData = buf.subarray(dataStart, dataEnd);
  let decompressed;
  try {
    decompressed = zlib.inflateSync(rawData);
  } catch (e) {
    try {
      decompressed = zlib.inflateRawSync(rawData);
    } catch (e2) {
      decompressed = rawData;
    }
  }

  streams.push(decompressed);
  pos = endstreamMarker + 9;
}

const cmaps = {};
for (let i = 0; i < streams.length; i++) {
  const text = streams[i].toString('latin1');
  if (text.includes('beginbfchar') || text.includes('beginbfrange')) {
    const bfcharRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    let cm;
    const map = {};
    while ((cm = bfcharRegex.exec(text)) !== null) {
      const src = parseInt(cm[1], 16);
      let dst = '';
      for (let j = 0; j < cm[2].length; j += 4) {
        dst += String.fromCharCode(parseInt(cm[2].substr(j, 4), 16));
      }
      map[src] = dst;
    }

    const bfrangeRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    while ((cm = bfrangeRegex.exec(text)) !== null) {
      const start = parseInt(cm[1], 16);
      const end = parseInt(cm[2], 16);
      let dstStart = parseInt(cm[3], 16);
      for (let s = start; s <= end; s++) {
        map[s] = String.fromCharCode(dstStart++);
      }
    }

    const bfrangeArrayRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([^\]]+)\]/g;
    while ((cm = bfrangeArrayRegex.exec(text)) !== null) {
      const start = parseInt(cm[1], 16);
      const items = cm[3].trim().split(/\s+/).map(x => x.replace(/[<>]/g, ''));
      items.forEach((hex, idx) => {
        let chars = '';
        for (let j = 0; j < hex.length; j += 4) {
          chars += String.fromCharCode(parseInt(hex.substr(j, 4), 16));
        }
        map[start + idx] = chars;
      });
    }
    cmaps[i] = map;
  }
}

const allCmaps = Object.assign({}, ...Object.values(cmaps));

let extracted = [];
for (let i = 0; i < streams.length; i++) {
  const text = streams[i].toString('latin1');
  if (text.includes('BT') || text.includes('ET')) {
    const lines = text.split('\n');
    for (const line of lines) {
      if (line.includes('Tj') || line.includes('TJ')) {
        const hexMatches = line.matchAll(/<([0-9a-fA-F]+)>/g);
        let str = '';
        for (const hm of hexMatches) {
          const hex = hm[1];
          for (let j = 0; j < hex.length; j += 4) {
            const code = parseInt(hex.substr(j, 4), 16);
            str += allCmaps[code] || '';
          }
        }
        const asciiMatches = line.matchAll(/\((.*?)\)/g);
        for (const am of asciiMatches) {
          str += am[1];
        }
        if (str.trim()) {
          extracted.push(str.trim());
        }
      }
    }
  }
}

fs.writeFileSync('extracted_lines.json', JSON.stringify(extracted, null, 2));
console.log('Total extracted text fragments:', extracted.length);
process.exit(0);
