import assert from "node:assert/strict";
import { zipSync } from "fflate";
import { describe, it } from "node:test";
import { parseOfficeEventWorkbook } from "../src/services/officeEventImport.service";

const createWorkbook = (
  extraFiles: Record<string, string> = {},
): Buffer => {
  const dateSerial =
    (Date.UTC(2026, 11, 24, 11, 30) - Date.UTC(1899, 11, 30)) / 86_400_000;
  const files = {
    "[Content_Types].xml": `<?xml version="1.0"?><Types/>`,
    "xl/workbook.xml": `<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr date1904="0"/><sheets><sheet name="Events" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0"?><Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/styles.xml": `<?xml version="1.0"?><styleSheet><numFmts count="0"/><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>title</t></is></c><c r="B1" t="inlineStr"><is><t>description</t></is></c><c r="C1" t="inlineStr"><is><t>eventDate</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Town &amp; Hall</t></is></c><c r="B2" t="inlineStr"><is><t>Company updates</t></is></c><c r="C2" s="1"><v>${dateSerial}</v></c></row></sheetData></worksheet>`,
  };
  const zipEntries = Object.fromEntries(
    Object.entries({ ...files, ...extraFiles }).map(([name, content]) => [
      name,
      new TextEncoder().encode(content),
    ]),
  );
  return Buffer.from(zipSync(zipEntries));
};

describe("office event workbook parser", () => {
  it("reads Excel workbooks and interprets native date cells as India time", async () => {
    const result = parseOfficeEventWorkbook(createWorkbook(), "events.xlsx");

    assert.deepEqual(result.errors, []);
    assert.equal(result.events.length, 1);
    assert.equal(result.events[0].title, "Town & Hall");
    assert.equal(
      result.events[0].eventDate.toISOString(),
      "2026-12-24T06:00:00.000Z",
    );
  });

  it("reads CSV templates and reports invalid rows without discarding valid rows", async () => {
    const file = Buffer.from(
      [
        "title,description,eventDate",
        '"Town Hall","Company updates","2026-12-24T11:30:00+05:30"',
        '"","Missing title","2026-12-24T11:30:00+05:30"',
      ].join("\n"),
    );
    const result = parseOfficeEventWorkbook(file, "events.csv");

    assert.equal(result.events.length, 1);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /^Row 3:/);
    assert.equal(
      result.events[0].eventDate.toISOString(),
      "2026-12-24T06:00:00.000Z",
    );
  });

  it("rejects workbooks missing required column headers", async () => {
    const file = Buffer.from("name,details,date\nTown Hall,Updates,2026-12-24");
    const result = parseOfficeEventWorkbook(file, "events.csv");

    assert.deepEqual(result.events, []);
    assert.match(result.errors[0], /title, description, and eventDate/);
  });

  it("rejects workbook archives containing path traversal entries", () => {
    const result = parseOfficeEventWorkbook(
      createWorkbook({ "../outside.xml": "<unsafe/>" }),
      "events.xlsx",
    );

    assert.deepEqual(result.events, []);
    assert.match(result.errors[0], /valid or supported workbook/);
  });
});
