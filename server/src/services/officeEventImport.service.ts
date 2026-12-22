import { parse as parseCsv } from "csv-parse/sync";
import { unzipSync } from "fflate";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import path from "node:path";
import {
  createOfficeEventSchema,
  type OfficeEventInput,
} from "../validators/officeEvent.validator";

const MAX_IMPORT_ROWS = 500;
const MAX_ZIP_ENTRIES = 100;
const MAX_UNCOMPRESSED_BYTES = 10 * 1024 * 1024;
const MAX_ZIP_ENTRY_BYTES = 5 * 1024 * 1024;
const INDIA_OFFSET = "+05:30";
const EXCEL_EPOCH_1900 = Date.UTC(1899, 11, 30);
const EXCEL_EPOCH_1904 = Date.UTC(1904, 0, 1);
const BUILTIN_DATE_FORMATS = new Set([
  14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35,
  36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58,
]);

export interface OfficeEventImportResult {
  events: OfficeEventInput[];
  errors: string[];
}

type XmlRecord = Record<string, unknown>;

const xmlParser = new XMLParser({
  attributeNamePrefix: "@",
  ignoreAttributes: false,
  parseAttributeValue: false,
  parseTagValue: false,
  processEntities: false,
  trimValues: true,
});

const asRecord = (value: unknown): XmlRecord | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as XmlRecord)
    : null;

const asArray = (value: unknown): unknown[] =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value];

const decodeXmlEntities = (value: string): string =>
  value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity) => {
    const body = entity.slice(1, -1);
    if (body === "amp") return "&";
    if (body === "lt") return "<";
    if (body === "gt") return ">";
    if (body === "quot") return '"';
    if (body === "apos") return "'";
    const codePoint = body.toLowerCase().startsWith("#x")
      ? Number.parseInt(body.slice(2), 16)
      : Number.parseInt(body.slice(1), 10);
    return Number.isInteger(codePoint) &&
      codePoint > 0 &&
      codePoint <= 0x10ffff &&
      (codePoint < 0xd800 || codePoint > 0xdfff)
      ? String.fromCodePoint(codePoint)
      : entity;
  });

const getXmlText = (value: unknown): string => {
  if (typeof value === "string" || typeof value === "number") {
    return decodeXmlEntities(String(value));
  }
  if (Array.isArray(value)) return value.map(getXmlText).join("");
  const record = asRecord(value);
  return record
    ? getXmlText(
        record["#text"] ?? record.t ?? record.r ?? record.si ?? record.is ?? "",
      )
    : "";
};

const normalizeHeader = (value: unknown): string =>
  typeof value === "string"
    ? value.trim().toLowerCase().replace(/[\s_-]/g, "")
    : "";

const formatIndiaDateTime = (date: Date): string => {
  const parts = [
    date.getUTCFullYear().toString().padStart(4, "0"),
    (date.getUTCMonth() + 1).toString().padStart(2, "0"),
    date.getUTCDate().toString().padStart(2, "0"),
  ];
  const time = [
    date.getUTCHours().toString().padStart(2, "0"),
    date.getUTCMinutes().toString().padStart(2, "0"),
    date.getUTCSeconds().toString().padStart(2, "0"),
  ];
  return `${parts.join("-")}T${time.join(":")}${INDIA_OFFSET}`;
};

const findEndOfCentralDirectory = (buffer: Buffer): number => {
  const minimum = Math.max(0, buffer.length - 22 - 65_535);
  for (let offset = buffer.length - 22; offset >= minimum; offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) return offset;
  }
  throw new Error("Invalid ZIP workbook");
};

const validateWorkbookArchive = (buffer: Buffer): void => {
  if (buffer.length < 22) throw new Error("Invalid ZIP workbook");

  const endOffset = findEndOfCentralDirectory(buffer);
  const diskNumber = buffer.readUInt16LE(endOffset + 4);
  const centralDirectoryDisk = buffer.readUInt16LE(endOffset + 6);
  const entriesOnDisk = buffer.readUInt16LE(endOffset + 8);
  const entryCount = buffer.readUInt16LE(endOffset + 10);
  const centralDirectorySize = buffer.readUInt32LE(endOffset + 12);
  const centralDirectoryOffset = buffer.readUInt32LE(endOffset + 16);

  if (
    diskNumber !== 0 ||
    centralDirectoryDisk !== 0 ||
    entriesOnDisk !== entryCount ||
    entryCount === 0xffff ||
    centralDirectorySize === 0xffffffff ||
    centralDirectoryOffset === 0xffffffff ||
    entryCount > MAX_ZIP_ENTRIES ||
    centralDirectoryOffset + centralDirectorySize > endOffset
  ) {
    throw new Error("Unsupported or oversized ZIP workbook");
  }

  let offset = centralDirectoryOffset;
  let totalUncompressedBytes = 0;
  const filenames = new Set<string>();

  for (let index = 0; index < entryCount; index += 1) {
    if (
      offset + 46 > buffer.length ||
      buffer.readUInt32LE(offset) !== 0x02014b50
    ) {
      throw new Error("Invalid ZIP directory");
    }

    const flags = buffer.readUInt16LE(offset + 8);
    const compressionMethod = buffer.readUInt16LE(offset + 10);
    const compressedBytes = buffer.readUInt32LE(offset + 20);
    const uncompressedBytes = buffer.readUInt32LE(offset + 24);
    const filenameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const recordEnd =
      offset + 46 + filenameLength + extraLength + commentLength;

    if (
      recordEnd > centralDirectoryOffset + centralDirectorySize ||
      (flags & 1) !== 0 ||
      (compressionMethod !== 0 && compressionMethod !== 8) ||
      compressedBytes === 0xffffffff ||
      uncompressedBytes > MAX_ZIP_ENTRY_BYTES ||
      uncompressedBytes === 0xffffffff ||
      (compressedBytes === 0 && uncompressedBytes > 0)
    ) {
      throw new Error("Unsupported or oversized ZIP entry");
    }

    const filename = buffer
      .toString("utf8", offset + 46, offset + 46 + filenameLength)
      .replaceAll("\\", "/");
    if (
      localHeaderOffset + 30 > centralDirectoryOffset ||
      buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50
    ) {
      throw new Error("Invalid ZIP local file header");
    }
    const localFlags = buffer.readUInt16LE(localHeaderOffset + 6);
    const localMethod = buffer.readUInt16LE(localHeaderOffset + 8);
    const localFilenameLength = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart =
      localHeaderOffset + 30 + localFilenameLength + localExtraLength;
    const localFilename = buffer
      .toString("utf8", localHeaderOffset + 30, localHeaderOffset + 30 + localFilenameLength)
      .replaceAll("\\", "/");
    if (
      (localFlags & 1) !== 0 ||
      localMethod !== compressionMethod ||
      localFilename !== filename ||
      dataStart + compressedBytes > centralDirectoryOffset
    ) {
      throw new Error("Invalid ZIP local file entry");
    }
    const segments = filename.split("/");
    if (
      filename.startsWith("/") ||
      segments.includes("..") ||
      filenames.has(filename)
    ) {
      throw new Error("Invalid ZIP entry path");
    }

    filenames.add(filename);
    totalUncompressedBytes += uncompressedBytes;
    if (totalUncompressedBytes > MAX_UNCOMPRESSED_BYTES) {
      throw new Error("ZIP workbook expands beyond the allowed size");
    }
    offset = recordEnd;
  }

  if (offset !== centralDirectoryOffset + centralDirectorySize) {
    throw new Error("Invalid ZIP directory size");
  }
};

const readWorkbookFiles = (buffer: Buffer): Record<string, Uint8Array> => {
  validateWorkbookArchive(buffer);
  return unzipSync(buffer);
};

const parseXml = (files: Record<string, Uint8Array>, filename: string): unknown => {
  const file = files[filename];
  if (!file || file.byteLength > MAX_ZIP_ENTRY_BYTES) {
    throw new Error("Workbook is missing a required XML file");
  }
  const xml = new TextDecoder("utf-8", { fatal: true }).decode(file);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) {
    throw new Error("Workbook contains invalid XML");
  }
  return xmlParser.parse(xml);
};

const getWorksheetPath = (files: Record<string, Uint8Array>): string => {
  const workbook = asRecord(asRecord(parseXml(files, "xl/workbook.xml"))?.workbook);
  const firstSheet = asRecord(
    asArray(asRecord(workbook?.sheets)?.sheet)[0],
  );
  const relationshipId = firstSheet?.["@r:id"];
  if (typeof relationshipId !== "string") {
    throw new Error("Workbook has no first worksheet");
  }

  const relationships = asRecord(
    parseXml(files, "xl/_rels/workbook.xml.rels"),
  );
  const relation = asArray(relationships?.Relationships
    ? asRecord(relationships.Relationships)?.Relationship
    : undefined)
    .map(asRecord)
    .find((item) => item?.["@Id"] === relationshipId);
  const target = relation?.["@Target"];
  if (
    typeof target !== "string" ||
    target.startsWith("/") ||
    target.replaceAll("\\", "/").split("/").includes("..")
  ) {
    throw new Error("Workbook worksheet reference is invalid");
  }

  const worksheetPath = path.posix.normalize(
    path.posix.join("xl", target.replaceAll("\\", "/")),
  );
  if (!worksheetPath.startsWith("xl/") || !files[worksheetPath]) {
    throw new Error("Workbook worksheet is missing");
  }
  return worksheetPath;
};

const columnNumber = (reference: string): number => {
  const letters = reference.match(/^[A-Z]+/i)?.[0].toUpperCase();
  if (!letters) return 0;
  let result = 0;
  for (const letter of letters) {
    result = result * 26 + letter.charCodeAt(0) - 64;
  }
  return result;
};

const parseSharedStrings = (
  files: Record<string, Uint8Array>,
): string[] => {
  if (!files["xl/sharedStrings.xml"]) return [];
  const sharedStrings = asRecord(
    asRecord(parseXml(files, "xl/sharedStrings.xml"))?.sst,
  );
  return asArray(sharedStrings?.si).map((item) => {
    const record = asRecord(item);
    return getXmlText(record?.t ?? record?.r ?? "");
  });
};

const parseDateStyleIndexes = (
  files: Record<string, Uint8Array>,
): Set<number> => {
  if (!files["xl/styles.xml"]) return new Set();
  const styleSheet = asRecord(
    asRecord(parseXml(files, "xl/styles.xml"))?.styleSheet,
  );
  const customFormats = new Map<number, string>();
  const numberFormats = asRecord(styleSheet?.numFmts);
  for (const item of asArray(numberFormats?.numFmt)) {
    const format = asRecord(item);
    const id = Number(format?.["@numFmtId"]);
    const code = format?.["@formatCode"];
    if (Number.isSafeInteger(id) && typeof code === "string") {
      customFormats.set(id, code);
    }
  }

  return new Set(
    asArray(asRecord(styleSheet?.cellXfs)?.xf)
      .map((item, index) => {
        const numberFormatId = Number(asRecord(item)?.["@numFmtId"]);
        const customFormat = customFormats.get(numberFormatId) ?? "";
        const normalizedFormat = customFormat
          .replace(/"[^"]*"/g, "")
          .replace(/\\./g, "")
          .replace(/\[[^\]]+\]/g, "");
        return BUILTIN_DATE_FORMATS.has(numberFormatId) ||
          /[ymdhs]/i.test(normalizedFormat)
          ? index
          : -1;
      })
      .filter((index) => index >= 0),
  );
};

const getCellValue = (
  cell: XmlRecord,
  sharedStrings: string[],
  dateStyleIndexes: Set<number>,
  date1904: boolean,
): unknown => {
  if (cell.f !== undefined) return null;
  const rawValue = getXmlText(cell.v ?? "");
  const type = cell["@t"];

  if (type === "inlineStr") return getXmlText(asRecord(cell.is)?.t ?? cell.is);
  if (type === "s") {
    const index = Number(rawValue);
    return Number.isSafeInteger(index) ? sharedStrings[index] ?? null : null;
  }
  if (type === "str") return rawValue;
  if (type === "b") return rawValue === "1";
  if (type !== undefined && type !== "n") return null;

  const numericValue = Number(rawValue);
  if (!rawValue || !Number.isFinite(numericValue)) return null;
  const styleIndex = Number(cell["@s"] ?? 0);
  if (!dateStyleIndexes.has(styleIndex)) return numericValue;
  if (numericValue < 0 || numericValue > 2_958_465) return null;

  const epoch = date1904 ? EXCEL_EPOCH_1904 : EXCEL_EPOCH_1900;
  const date = new Date(epoch + numericValue * 86_400_000);
  return Number.isNaN(date.getTime()) ? null : formatIndiaDateTime(date);
};

const parseXlsxRows = (buffer: Buffer): unknown[][] => {
  const files = readWorkbookFiles(buffer);
  const workbook = asRecord(
    asRecord(parseXml(files, "xl/workbook.xml"))?.workbook,
  );
  const date1904 =
    asRecord(workbook?.workbookPr)?.["@date1904"] === "1" ||
    asRecord(workbook?.workbookPr)?.["@date1904"] === "true";
  const worksheet = asRecord(parseXml(files, getWorksheetPath(files)))?.worksheet;
  const sheetData = asRecord(worksheet)?.sheetData;
  const rows = asArray(asRecord(sheetData)?.row);
  const sharedStrings = parseSharedStrings(files);
  const dateStyleIndexes = parseDateStyleIndexes(files);

  return rows.map((row) => {
    const record = asRecord(row);
    const cells = asArray(record?.c);
    if (cells.length > 16) {
      throw new Error("Workbook rows may contain at most 16 columns");
    }
    const values: unknown[] = [];
    for (const item of cells) {
      const cell = asRecord(item);
      const reference = cell?.["@r"];
      if (!cell || typeof reference !== "string") continue;
      const column = columnNumber(reference);
      if (column < 1 || column > 16) {
        throw new Error("Workbook rows may contain at most 16 columns");
      }
      values[column - 1] = getCellValue(
        cell,
        sharedStrings,
        dateStyleIndexes,
        date1904,
      );
    }
    return values;
  });
};

const buildImportResult = (rows: unknown[][]): OfficeEventImportResult => {
  if (rows.length === 0) {
    return { events: [], errors: ["The workbook does not contain a header row."] };
  }
  if (rows.length > MAX_IMPORT_ROWS + 1) {
    return {
      events: [],
      errors: [`Import at most ${MAX_IMPORT_ROWS} event rows at a time.`],
    };
  }

  const headers = rows[0].map(normalizeHeader);
  const columns = new Map<string, number>();
  const duplicateHeaders = new Set<string>();
  headers.forEach((header, index) => {
    if (!header) return;
    if (columns.has(header)) duplicateHeaders.add(header);
    columns.set(header, index);
  });
  const titleColumn = columns.get("title");
  const descriptionColumn = columns.get("description");
  const dateColumn = columns.get("eventdate");
  if (
    duplicateHeaders.size > 0 ||
    titleColumn === undefined ||
    descriptionColumn === undefined ||
    dateColumn === undefined
  ) {
    return {
      events: [],
      errors: [
        "The first row must contain one each of title, description, and eventDate columns.",
      ],
    };
  }

  const events: OfficeEventInput[] = [];
  const errors: string[] = [];
  rows.slice(1).forEach((row, index) => {
    if (row.every((value) => value === undefined || value === null || value === "")) {
      return;
    }
    const parsed = createOfficeEventSchema.safeParse({
      title: typeof row[titleColumn] === "string" ? row[titleColumn] : null,
      description:
        typeof row[descriptionColumn] === "string"
          ? row[descriptionColumn]
          : null,
      eventDate:
        typeof row[dateColumn] === "string" ? row[dateColumn] : null,
    });
    if (!parsed.success) {
      errors.push(
        `Row ${index + 2}: ${parsed.error.issues[0]?.message ?? "Invalid event data"}`,
      );
      return;
    }
    events.push(parsed.data);
  });

  return { events, errors };
};

export const parseOfficeEventWorkbook = (
  buffer: Buffer,
  originalName: string,
): OfficeEventImportResult => {
  try {
    if (originalName.toLowerCase().endsWith(".csv")) {
      const rows = parseCsv(buffer, {
        bom: true,
        max_record_size: 20_000,
        relax_column_count: false,
        skip_empty_lines: true,
      });
      return buildImportResult(rows);
    }
    return buildImportResult(parseXlsxRows(buffer));
  } catch {
    return {
      events: [],
      errors: ["The uploaded file is not a valid or supported workbook."],
    };
  }
};
