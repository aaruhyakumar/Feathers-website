"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { CuratedRail, HomepageBanner } from "@/lib/api/types";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function AdminContentPage() {
  const { user, permissions } = useAdminAuth();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);

  const [draftBanners, setDraftBanners] = useState<HomepageBanner[] | null>(null);
  const [draftRails, setDraftRails] = useState<CuratedRail[] | null>(null);
  const [addProdQuery, setAddProdQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["admin-content"],
    queryFn: () => api.content.get(),
    enabled: Boolean(user && permissions?.canManageContent),
  });

  const { data: productLookup } = useQuery({
    queryKey: ["admin-content-products", addProdQuery],
    queryFn: () =>
      api.products.list({ page: 1, pageSize: 8, search: addProdQuery }),
    enabled: Boolean(user && permissions?.canManageContent),
  });

  const banners = draftBanners ?? data?.banners ?? [];
  const rails = draftRails ?? data?.rails ?? [];

  const saveBannersMutation = useMutation({
    mutationFn: (b: HomepageBanner[]) => api.content.saveBanners(b),
    onSuccess: () => {
      setDraftBanners(null);
      setNotice("Homepage banners saved.");
      queryClient.invalidateQueries({ queryKey: ["admin-content"] });
    },
  });

  const saveRailsMutation = useMutation({
    mutationFn: (r: CuratedRail[]) => api.content.saveRails(r),
    onSuccess: () => {
      setDraftRails(null);
      setNotice("Curated product rails updated.");
      queryClient.invalidateQueries({ queryKey: ["admin-content"] });
    },
  });

  if (user && !permissions?.canManageContent) {
    return (
      <AdminShell title="Content & Rails" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Manager or Owner access required.
        </div>
      </AdminShell>
    );
  }

  const moveBanner = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= banners.length) return;
    const copy = [...banners];
    const [picked] = copy.splice(idx, 1);
    copy.splice(target, 0, picked);
    setDraftBanners(copy);
  };

  const moveRailProduct = (railIdx: number, prodIdx: number, dir: -1 | 1) => {
    const rail = rails[railIdx];
    const target = prodIdx + dir;
    if (!rail || target < 0 || target >= rail.productIds.length) return;
    const ids = [...rail.productIds];
    const [picked] = ids.splice(prodIdx, 1);
    ids.splice(target, 0, picked);
    setDraftRails(rails.map((r, i) => (i === railIdx ? { ...r, productIds: ids } : r)));
  };

  return (
    <AdminShell
      title="Homepage Content & Rails"
      subtitle="Reorder storefront hero banners, New Arrivals, and Best Sellers with scheduled publish dates."
    >
      <div className="space-y-6 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        {/* Homepage Banners */}
        <Card>
          <CardHeader>
            <CardTitle>Homepage Banners ({banners.length})</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setDraftBanners([
                    ...banners,
                    {
                      id: `ban-${Date.now()}`,
                      title: "NEW TOURNAMENT DROP",
                      subtitle: "Limited edition Yonex pro frames",
                      ctaLabel: "Explore",
                      ctaHref: "/collections/racquets",
                      imageUrl: "/hero/scene-3.jpg",
                      scheduledPublishAt: new Date().toISOString(),
                      isActive: true,
                    },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" />
                Add Banner
              </Button>
              <Button
                type="button"
                size="sm"
                variant="accent"
                onClick={() => saveBannersMutation.mutate(banners)}
              >
                Save Banners
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {banners.map((ban, idx) => (
              <div
                key={ban.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 rounded-xl border border-[var(--admin-border)] p-3 text-xs items-center"
              >
                <div className="md:col-span-4">
                  <Input
                    aria-label="Banner title"
                    value={ban.title}
                    onChange={(e) =>
                      setDraftBanners(
                        banners.map((b, i) => (i === idx ? { ...b, title: e.target.value } : b))
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3">
                  <Input
                    aria-label="Banner subtitle"
                    value={ban.subtitle}
                    onChange={(e) =>
                      setDraftBanners(
                        banners.map((b, i) => (i === idx ? { ...b, subtitle: e.target.value } : b))
                      )
                    }
                  />
                </div>
                <div className="md:col-span-2">
                  <Input
                    type="date"
                    aria-label="Scheduled publish date"
                    value={ban.scheduledPublishAt.slice(0, 10)}
                    onChange={(e) =>
                      setDraftBanners(
                        banners.map((b, i) =>
                          i === idx
                            ? { ...b, scheduledPublishAt: new Date(e.target.value).toISOString() }
                            : b
                        )
                      )
                    }
                  />
                </div>
                <div className="md:col-span-3 flex items-center justify-end gap-1.5">
                  <label className="inline-flex items-center gap-1 mr-2">
                    <input
                      type="checkbox"
                      checked={ban.isActive}
                      onChange={(e) =>
                        setDraftBanners(
                          banners.map((b, i) =>
                            i === idx ? { ...b, isActive: e.target.checked } : b
                          )
                        )
                      }
                    />
                    Active
                  </label>
                  <Button type="button" size="sm" variant="outline" aria-label={`Move ${ban.title} banner up`} onClick={() => moveBanner(idx, -1)}>
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                  <Button type="button" size="sm" variant="outline" aria-label={`Move ${ban.title} banner down`} onClick={() => moveBanner(idx, 1)}>
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${ban.title} banner`}
                    onClick={() => setDraftBanners(banners.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Curated Rails */}
        <Card>
          <CardHeader>
            <CardTitle>Curated Storefront Rails</CardTitle>
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() => saveRailsMutation.mutate(rails)}
            >
              Save Curated Rails
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {rails.map((rail, railIdx) => (
              <div
                key={rail.id}
                className="rounded-2xl border border-[var(--admin-border)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="font-semibold text-sm">{rail.title}</div>
                  <Input
                    type="date"
                    aria-label={`${rail.title} publish date`}
                    value={rail.scheduledPublishAt.slice(0, 10)}
                    onChange={(e) =>
                      setDraftRails(
                        rails.map((r, i) =>
                          i === railIdx
                            ? { ...r, scheduledPublishAt: new Date(e.target.value).toISOString() }
                            : r
                        )
                      )
                    }
                    className="w-36"
                  />
                </div>

                <div className="space-y-1.5">
                  {rail.productIds.map((pid, pIdx) => {
                    const matched = productLookup?.items.find((p) => p.id === pid);
                    return (
                      <div
                        key={pid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--admin-border)] px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium">
                          #{pIdx + 1} · {matched?.name ?? pid}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`Move ${matched?.name ?? pid} up`}
                            onClick={() => moveRailProduct(railIdx, pIdx, -1)}
                          >
                            <ArrowUp className="w-3 h-3" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`Move ${matched?.name ?? pid} down`}
                            onClick={() => moveRailProduct(railIdx, pIdx, 1)}
                          >
                            <ArrowDown className="w-3 h-3" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-label={`Remove ${matched?.name ?? pid} from rail`}
                            onClick={() =>
                              setDraftRails(
                                rails.map((r, i) =>
                                  i === railIdx
                                    ? {
                                        ...r,
                                        productIds: r.productIds.filter((_, j) => j !== pIdx),
                                      }
                                    : r
                                )
                              )
                            }
                          >
                            <Trash2 className="w-3 h-3 text-[#DC2626]" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[var(--admin-border)] space-y-2">
                  <Input
                    placeholder="Search product to append to rail..."
                    value={addProdQuery}
                    onChange={(e) => setAddProdQuery(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(productLookup?.items ?? [])
                      .filter((p) => !rail.productIds.includes(p.id))
                      .slice(0, 4)
                      .map((p) => (
                        <Button
                          key={p.id}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setDraftRails(
                              rails.map((r, i) =>
                                i === railIdx
                                  ? { ...r, productIds: [...r.productIds, p.id] }
                                  : r
                              )
                            )
                          }
                        >
                          + {p.name}
                        </Button>
                      ))}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
