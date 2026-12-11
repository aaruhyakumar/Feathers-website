import { z } from "zod";
import { ProductCategorySchema } from "@/lib/api/types";

export const ImportRowSchema = z.object({
  productName: z.string().trim().min(2, "Product name must be at least 2 characters"),
  brand: z.string().trim().min(1, "Brand is required"),
  series: z.string().trim().min(1, "Series is required"),
  category: ProductCategorySchema,
  sku: z.string().trim().min(3, "SKU must be at least 3 characters"),
  barcode: z.string().trim().min(6, "Barcode must be at least 6 digits"),
  colour: z.string().trim().min(1, "Colour is required"),
  sizeOrSpec: z.string().trim().min(1, "Size/spec is required"),
  priceRs: z.coerce
    .number()
    .positive("Price must be greater than 0"),
  costPriceRs: z.coerce
    .number()
    .nonnegative("Cost price cannot be negative"),
  stockQty: z.coerce
    .number()
    .int("Stock quantity must be a whole integer")
    .nonnegative("Stock quantity cannot be negative"),
  hsnCode: z.string().trim().min(4, "HSN code must be at least 4 digits"),
  gstRatePercent: z.coerce
    .number()
    .refine((v) => [0, 5, 12, 18, 28].includes(v), {
      message: "GST rate must be 0, 5, 12, 18, or 28%",
    }),
});

export type ImportNormalizedRow = z.infer<typeof ImportRowSchema>;

export interface CsvParseResult {
  headers: string[];
  rows: Array<Record<string, string>>;
}

export function parseCsvText(csvText: string): CsvParseResult {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const splitLine = (line: string): string[] => {
    const cells: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const headers = splitLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const cols = splitLine(line);
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = cols[idx] ?? "";
    });
    return rec;
  });

  return { headers, rows };
}

export interface ImportValidationRowError {
  rowNumber: number; // 1-based data row (excluding header)
  sku: string;
  field: string;
  message: string;
}

export interface ImportValidationResult {
  validRows: ImportNormalizedRow[];
  errors: ImportValidationRowError[];
}

export function validateMappedImportRows(
  rawRows: Array<Record<string, string>>,
  columnMap: Record<keyof ImportNormalizedRow, string>,
  existingSkus: Set<string> = new Set()
): ImportValidationResult {
  const validRows: ImportNormalizedRow[] = [];
  const errors: ImportValidationRowError[] = [];
  const seenSkusInBatch = new Set<string>();

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 1;
    const candidate: Record<string, string> = {};
    for (const [targetField, sourceHeader] of Object.entries(columnMap)) {
      candidate[targetField] = sourceHeader ? raw[sourceHeader] ?? "" : "";
    }

    const parsed = ImportRowSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({
          rowNumber,
          sku: candidate.sku || "(missing SKU)",
          field: String(issue.path[0] ?? "row"),
          message: issue.message,
        });
      }
      return;
    }

    const skuUpper = parsed.data.sku.toUpperCase();
    if (seenSkusInBatch.has(skuUpper)) {
      errors.push({
        rowNumber,
        sku: parsed.data.sku,
        field: "sku",
        message: `Duplicate SKU "${parsed.data.sku}" within import file`,
      });
      return;
    }
    if (parsed.data.costPriceRs > parsed.data.priceRs) {
      errors.push({
        rowNumber,
        sku: parsed.data.sku,
        field: "costPriceRs",
        message: "Cost price exceeds selling price",
      });
      return;
    }

    // Existing SKUs are allowed for upserts, but track batch uniqueness
    void existingSkus;
    seenSkusInBatch.add(skuUpper);
    validRows.push(parsed.data);
  });

  return { validRows, errors };
}

export const SAMPLE_PRODUCT_IMPORT_CSV = [
  "productName,brand,series,category,sku,barcode,colour,sizeOrSpec,priceRs,costPriceRs,stockQty,hsnCode,gstRatePercent",
  "Yonex Astrox 99 Pro,Yonex,Astrox,racquets,FB-RAC-991-4U,8901234569911,Cherry Sunburst,4U G5,16990,11500,14,9506,12",
  "Li-Ning Blade Pro V2,Li-Ning,Blade Pro,shoes,FB-SHO-209-9,8901234562099,White Gold,UK 9,6490,4200,9,6404,12",
  "Victor Super Dry Overgrip,Victor,Aero Cushion,grips,FB-GRP-118-3PK,8901234561188,Neon Yellow,3-Pack,390,210,45,9506,12",
].join("\n");
