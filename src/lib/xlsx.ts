import { inflateRawSync } from "node:zlib";

// A minimal reader for the first worksheet of an .xlsx file (a zip of XML
// files), enough for simple exports such as QuickBooks payroll reports.
// Returns the rows as arrays of cell text.

function unzip(buf: Buffer) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("Not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Bad zip directory");
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLength = buf.readUInt16LE(p + 28);
    const extraLength = buf.readUInt16LE(p + 30);
    const commentLength = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLength);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + size);
    files.set(name, method === 8 ? inflateRawSync(data) : data);
    p += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

function decode(xml: string) {
  return xml
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&");
}

// All the <t> text inside an element, joined (rich text has several runs).
const textOf = (xml: string) => decode([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

// Some exporters write prefixed tags (<x:row>); drop the prefixes.
const xmlOf = (file: Buffer) => file.toString("utf8").replace(/<(\/?)[A-Za-z0-9]+:/g, "<$1");

function columnIndex(ref: string) {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  return [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
}

export function readFirstSheet(buf: Buffer): string[][] {
  const files = unzip(buf);
  const sheet = files.get("xl/worksheets/sheet1.xml");
  if (!sheet) throw new Error("No worksheet found");
  const shared = files.get("xl/sharedStrings.xml");
  const strings = shared ? [...xmlOf(shared).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1])) : [];

  return [...xmlOf(sheet).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((row) => {
    const cells: string[] = [];
    for (const c of row[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const body = c[2] ?? "";
      const ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1] ?? "";
      const type = /t="(\w+)"/.exec(attrs)?.[1];
      const value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let text = "";
      if (type === "s" && value != null) text = strings[Number(value)] ?? "";
      else if (type === "inlineStr") text = textOf(body);
      else if (value != null) text = decode(value);
      cells[ref ? columnIndex(ref) : cells.length] = text;
    }
    return Array.from(cells, (v) => v ?? "");
  });
}
