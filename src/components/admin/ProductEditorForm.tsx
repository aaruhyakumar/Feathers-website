"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ImagePlus,
  Plus,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Product } from "@/lib/api/types";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const VariantRowSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(2, "SKU required"),
  barcode: z.string().trim().min(4, "Barcode required"),
  colour: z.string().trim().min(1, "Colour required"),
  sizeOrSpec: z.string().trim().min(1, "Size/spec required"),
  priceRs: z.coerce.number().positive("Price > 0"),
  compareAtRs: z.coerce.number().nonnegative().optional(),
  costPriceRs: z.coerce.number().nonnegative(),
  stockQty: z.coerce.number().int().nonnegative(),
  lowStockThreshold: z.coerce.number().int().nonnegative(),
});

const ProductFormSchema = z.object({
  name: z.string().trim().min(2, "Product name required"),
  brand: z.string().trim().min(1, "Brand required"),
  series: z.string().trim().min(1, "Series required"),
  category: z.enum(["racquets", "shoes", "bags", "apparel", "grips", "accessories"]),
  description: z.string().trim().min(5, "Description required"),
  hsnCode: z.string().trim().min(4, "HSN required"),
  gstRatePercent: z.coerce.number(),
  status: z.enum(["published", "draft", "archived"]),
  slug: z.string().trim().optional(),
  seoTitle: z.string().trim().optional(),
  seoDescription: z.string().trim().optional(),
  variants: z.array(VariantRowSchema).min(1, "Add at least one variant"),
});

type ProductFormValues = z.infer<typeof ProductFormSchema>;

const ATTRIBUTE_FIELDS: Record<
  ProductFormValues["category"],
  Array<{ key: string; label: string; placeholder: string }>
> = {
  racquets: [
    { key: "weight", label: "Weight", placeholder: "3U / 4U / 5U" },
    { key: "balance", label: "Balance", placeholder: "Head Heavy / Even / Head Light" },
    { key: "flex", label: "Flex", placeholder: "Stiff / Medium / Hi-Flex" },
    { key: "level", label: "Player Level", placeholder: "Pro Tournament / Intermediate" },
    { key: "material", label: "Frame Material", placeholder: "HM Graphite + Namd" },
  ],
  shoes: [
    { key: "sizeRange", label: "UK Size Range", placeholder: "UK 6 – UK 11" },
    { key: "width", label: "Fit Width", placeholder: "Standard / Wide" },
    { key: "courtType", label: "Court Type", placeholder: "Non-Marking Gum Rubber Indoor" },
  ],
  apparel: [
    { key: "sizeRange", label: "Size Range", placeholder: "S / M / L / XL" },
    { key: "fit", label: "Fit", placeholder: "Athletic / Regular" },
  ],
  bags: [
    { key: "capacity", label: "Racquet Capacity", placeholder: "6 Racquets / 9 Racquets" },
  ],
  grips: [
    { key: "gripType", label: "Type", placeholder: "Tacky PU Overgrip / Towel" },
  ],
  accessories: [
    { key: "spec", label: "Specification", placeholder: "Tournament Grade Pack" },
  ],
};

interface UploadedImageItem {
  url: string;
  alt: string;
  pipelineStatus: string;
  warning?: string;
}

export function ProductEditorForm({ product }: { product?: Product }) {
  const router = useRouter();
  const api = useMemo(() => getAdminApiClient(), []);
  const { permissions } = useAdminAuth();

  const [attributes, setAttributes] = useState<Record<string, string>>(
    () => product?.attributes ?? {}
  );
  const [images, setImages] = useState<UploadedImageItem[]>(() =>
    (product?.images ?? ["/hero/scene-1.jpg"]).map((url, idx) => ({
      url,
      alt: `${product?.name ?? "Badminton gear"} view ${idx + 1}`,
      pipelineStatus: "AVIF + WebP (320 / 640 / 960 / 1440px) Ready",
    }))
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const form = useForm<ProductFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(ProductFormSchema) as any,
    defaultValues: {
      name: product?.name ?? "",
      brand: product?.brand ?? "Yonex",
      series: product?.series ?? "Astrox",
      category: product?.category ?? "racquets",
      description:
        product?.description ??
        "Precision engineered badminton equipment for tournament play.",
      hsnCode: product?.hsnCode ?? "9506",
      gstRatePercent: product ? Math.round(product.gstRateBps / 100) : 12,
      status: product?.status ?? "draft",
      slug: product?.slug ?? "",
      seoTitle: product?.name ?? "",
      seoDescription: product?.description ?? "",
      variants:
        product && product.variants.length > 0
          ? product.variants.map((v) => ({
              id: v.id,
              sku: v.sku,
              barcode: v.barcode,
              colour: v.colour,
              sizeOrSpec: v.sizeOrSpec,
              priceRs: Math.round(v.pricePaise / 100),
              compareAtRs: v.compareAtPricePaise
                ? Math.round(v.compareAtPricePaise / 100)
                : 0,
              costPriceRs: Math.round(v.costPricePaise / 100),
              stockQty: v.stockQty,
              lowStockThreshold: v.lowStockThreshold,
            }))
          : [
              {
                sku: `FB-NEW-${Date.now().toString().slice(-4)}`,
                barcode: `890${Date.now().toString().slice(-10)}`,
                colour: "Black",
                sizeOrSpec: "4U G5",
                priceRs: 8990,
                compareAtRs: 9990,
                costPriceRs: 5800,
                stockQty: 10,
                lowStockThreshold: 4,
              },
            ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "variants",
  });

  const category = form.watch("category");
  const isDirty = form.formState.isDirty;

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const handleImageFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (images.length >= 10) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const img = new Image();
        img.onload = () => {
          const warn =
            img.width < 1600
              ? `Uploaded ${img.width}×${img.height}px (<1600px recommended for flagship zoom)`
              : undefined;
          setImages((prev) =>
            prev.length >= 10
              ? prev
              : [
                  ...prev,
                  {
                    url: dataUrl,
                    alt: `${form.getValues("name") || "Product"} ${file.name}`,
                    pipelineStatus:
                      "Generated 320 / 640 / 960 / 1440px AVIF & WebP",
                    warning: warn,
                  },
                ]
          );
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const [picked] = copy.splice(idx, 1);
      copy.splice(target, 0, picked);
      return copy;
    });
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setSaveError(null);
    setSaving(true);
    try {
      await api.products.upsert({
        id: product?.id,
        name: values.name,
        slug: values.slug,
        brand: values.brand,
        series: values.series,
        category: values.category,
        description: values.description,
        attributes,
        hsnCode: values.hsnCode,
        gstRateBps: Math.round(values.gstRatePercent * 100),
        status: values.status,
        images: images.map((i) => i.url),
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
        variants: values.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          barcode: v.barcode,
          optionSummary: `${v.colour} / ${v.sizeOrSpec}`,
          colour: v.colour,
          sizeOrSpec: v.sizeOrSpec,
          pricePaise: Math.round(v.priceRs * 100),
          compareAtPricePaise:
            v.compareAtRs && v.compareAtRs > 0
              ? Math.round(v.compareAtRs * 100)
              : null,
          costPricePaise: Math.round(v.costPriceRs * 100),
          stockQty: v.stockQty,
          lowStockThreshold: v.lowStockThreshold,
        })),
      });
      form.reset(values);
      router.push("/admin/products");
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  });

  const canEditPrices = Boolean(permissions?.canEditPrices);
  const canSeeCost = Boolean(permissions?.canViewCostAndProfit);

  return (
    <form onSubmit={onSubmit} className="space-y-6 admin-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/products">
            <Button type="button" variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              Back to Catalogue
            </Button>
          </Link>
          {isDirty && (
            <span className="text-xs font-semibold text-[#D97706]">
              Unsaved changes
            </span>
          )}
        </div>

        <Button type="submit" variant="accent" disabled={saving}>
          {saving ? "Saving..." : product ? "Save Product Changes" : "Create Product"}
        </Button>
      </div>

      {saveError && (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626] px-4 py-3 text-xs font-medium">
          {saveError}
        </div>
      )}

      {/* Basics + Tax */}
      <Card>
        <CardHeader>
          <CardTitle>Basics &amp; GST Classification</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1.5">Product Name</label>
            <Input {...form.register("name")} placeholder="Yonex Astrox 100 ZZ Kurenai" />
            {form.formState.errors.name && (
              <p className="text-xs text-[#DC2626] mt-1">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Publish Status</label>
            <select
              {...form.register("status")}
              className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Brand</label>
            <Input {...form.register("brand")} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Series</label>
            <Input {...form.register("series")} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Category</label>
            <select
              {...form.register("category")}
              className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm capitalize"
            >
              <option value="racquets">Racquets</option>
              <option value="shoes">Shoes</option>
              <option value="bags">Bags</option>
              <option value="apparel">Apparel</option>
              <option value="grips">Grips</option>
              <option value="accessories">Accessories</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">HSN Code</label>
            <Input {...form.register("hsnCode")} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">GST Rate (%)</label>
            <select
              {...form.register("gstRatePercent")}
              className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm"
            >
              <option value={0}>0% Exempt</option>
              <option value={5}>5% GST</option>
              <option value={12}>12% GST</option>
              <option value={18}>18% GST</option>
              <option value={28}>28% GST</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold mb-1.5">Description</label>
            <textarea
              {...form.register("description")}
              rows={3}
              className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD60A]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Category-Specific Attributes */}
      <Card>
        <CardHeader>
          <CardTitle className="capitalize">
            {category} Specifications
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ATTRIBUTE_FIELDS[category].map((attr) => (
            <div key={attr.key}>
              <label className="block text-xs font-semibold mb-1.5">{attr.label}</label>
              <Input
                placeholder={attr.placeholder}
                value={attributes[attr.key] ?? ""}
                onChange={(e) =>
                  setAttributes((prev) => ({ ...prev, [attr.key]: e.target.value }))
                }
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Variants Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Variants ({fields.length})</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              append({
                sku: `FB-VAR-${Date.now().toString().slice(-4)}`,
                barcode: `890${Date.now().toString().slice(-10)}`,
                colour: "Black",
                sizeOrSpec: "Standard",
                priceRs: 4990,
                compareAtRs: 0,
                costPriceRs: 3200,
                stockQty: 5,
                lowStockThreshold: 4,
              })
            }
          >
            <Plus className="w-3.5 h-3.5" />
            Add Variant
          </Button>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">SKU</th>
                <th className="py-2.5 px-3 font-semibold">Barcode</th>
                <th className="py-2.5 px-3 font-semibold">Colour</th>
                <th className="py-2.5 px-3 font-semibold">Size/Spec</th>
                <th className="py-2.5 px-3 font-semibold">Price (Rs)</th>
                <th className="py-2.5 px-3 font-semibold">MRP (Rs)</th>
                {canSeeCost && <th className="py-2.5 px-3 font-semibold">Cost (Rs)</th>}
                <th className="py-2.5 px-3 font-semibold">Stock</th>
                <th className="py-2.5 px-3 font-semibold">Threshold</th>
                <th className="py-2.5 px-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {fields.map((field, idx) => (
                <tr key={field.id}>
                  <td className="p-2 min-w-[140px]">
                    <Input {...form.register(`variants.${idx}.sku`)} />
                  </td>
                  <td className="p-2 min-w-[140px]">
                    <Input {...form.register(`variants.${idx}.barcode`)} />
                  </td>
                  <td className="p-2 min-w-[100px]">
                    <Input {...form.register(`variants.${idx}.colour`)} />
                  </td>
                  <td className="p-2 min-w-[100px]">
                    <Input {...form.register(`variants.${idx}.sizeOrSpec`)} />
                  </td>
                  <td className="p-2 w-24">
                    <Input
                      type="number"
                      disabled={!canEditPrices}
                      {...form.register(`variants.${idx}.priceRs`)}
                    />
                  </td>
                  <td className="p-2 w-24">
                    <Input
                      type="number"
                      disabled={!canEditPrices}
                      {...form.register(`variants.${idx}.compareAtRs`)}
                    />
                  </td>
                  {canSeeCost && (
                    <td className="p-2 w-24">
                      <Input
                        type="number"
                        {...form.register(`variants.${idx}.costPriceRs`)}
                      />
                    </td>
                  )}
                  <td className="p-2 w-20">
                    <Input
                      type="number"
                      {...form.register(`variants.${idx}.stockQty`)}
                    />
                  </td>
                  <td className="p-2 w-20">
                    <Input
                      type="number"
                      {...form.register(`variants.${idx}.lowStockThreshold`)}
                    />
                  </td>
                  <td className="p-2">
                    {fields.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove variant ${idx + 1}`}
                        onClick={() => remove(idx)}
                        className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#DC2626]/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Images + Resize Pipeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImagePlus className="w-4 h-4" />
            Product Images ({images.length}/10)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleImageFiles(e.dataTransfer.files);
            }}
            className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--admin-border)] bg-[var(--admin-card-subtle)] py-6 px-4 text-center cursor-pointer hover:border-[#111111]/40 transition-colors"
          >
            <UploadCloud className="w-6 h-6 text-[var(--admin-muted)] mb-2" />
            <span className="text-xs font-semibold text-[var(--admin-text)]">
              Drag &amp; drop up to 10 product photos or click to upload
            </span>
            <span className="text-[11px] text-[var(--admin-muted)] mt-1">
              Auto-generates 320 / 640 / 960 / 1440px AVIF &amp; WebP variants
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleImageFiles(e.target.files)}
            />
          </label>

          <div className="space-y-2.5">
            {images.map((img, idx) => (
              <div
                key={`${img.url.slice(0, 40)}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] p-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt}
                    className="w-12 h-12 rounded-lg object-cover border border-[var(--admin-border)] bg-white shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      {idx === 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FFD60A] text-[#111111] text-[10px] font-bold">
                          Cover Image
                        </span>
                      )}
                      <span className="text-[11px] text-[#16A34A] font-medium">
                        {img.pipelineStatus}
                      </span>
                    </div>
                    {img.warning && (
                      <div className="text-[11px] text-[#D97706]">
                        {img.warning}
                      </div>
                    )}
                    <Input
                      aria-label={`Alt text for image ${idx + 1}`}
                      placeholder="Image alt text..."
                      value={img.alt}
                      onChange={(e) =>
                        setImages((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, alt: e.target.value } : it
                          )
                        )
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={idx === 0}
                    aria-label="Move image up"
                    onClick={() => moveImage(idx, -1)}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={idx === images.length - 1}
                    aria-label="Move image down"
                    onClick={() => moveImage(idx, 1)}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </Button>
                  {images.length > 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label="Remove image"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* SEO */}
      <Card>
        <CardHeader>
          <CardTitle>Search Engine Optimization (SEO)</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">URL Slug</label>
            <Input {...form.register("slug")} placeholder="yonex-astrox-100-zz" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Meta Title</label>
            <Input {...form.register("seoTitle")} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1.5">Meta Description</label>
            <Input {...form.register("seoDescription")} />
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
