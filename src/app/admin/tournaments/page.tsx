"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus, Trash2, Trophy } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { TournamentDrawMatch, TournamentExtended } from "@/lib/api/types";
import { formatAdminDate, formatRs } from "@/lib/format";
import { csvCell } from "@/lib/security/sanitize";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function AdminTournamentsPage() {
  const { user, permissions } = useAdminAuth();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);

  const [selectedId, setSelectedId] = useState<string>("trn-1");
  const [subTab, setSubTab] = useState<"registrations" | "draws" | "gallery">(
    "registrations"
  );
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: "" as string | undefined,
    title: "",
    city: "Bengaluru",
    venue: "",
    startDate: "2026-12-28",
    categories: "Men's Singles, Women's Singles, Open Doubles",
    entryFeeRs: "1200",
    capacity: "128",
    status: "open" as "open" | "closed" | "completed",
    rules: "",
  });

  const [draftDraws, setDraftDraws] = useState<TournamentDrawMatch[] | null>(null);
  const [draftGallery, setDraftGallery] = useState<string[] | null>(null);
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const { data: list = [] } = useQuery({
    queryKey: ["admin-tournaments"],
    queryFn: () => api.tournaments.list(),
    enabled: Boolean(user && permissions?.canManageTournaments),
  });

  const activeItem: TournamentExtended | undefined =
    list.find((t) => t.tournament.id === selectedId) ?? list[0];
  const currentId = activeItem?.tournament.id ?? selectedId;

  const { data: registrations = [] } = useQuery({
    queryKey: ["admin-tournament-regs", currentId],
    queryFn: () => api.tournaments.listRegistrations(currentId),
    enabled: Boolean(user && permissions?.canManageTournaments && currentId),
  });

  const upsertMutation = useMutation({
    mutationFn: () =>
      api.tournaments.upsert({
        id: form.id,
        title: form.title,
        city: form.city,
        venue: form.venue,
        startDate: new Date(form.startDate).toISOString(),
        categories: form.categories
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
        entryFeePaise: Math.round((Number(form.entryFeeRs) || 0) * 100),
        capacity: Number(form.capacity) || 64,
        status: form.status,
        rules: form.rules,
      }),
    onSuccess: (saved) => {
      setEditModalOpen(false);
      setSelectedId(saved.tournament.id);
      setNotice(`Saved tournament "${saved.tournament.title}".`);
      queryClient.invalidateQueries({ queryKey: ["admin-tournaments"] });
    },
  });

  const togglePayMutation = useMutation({
    mutationFn: (regId: string) => api.tournaments.toggleRegistrationPayment(regId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tournament-regs", currentId] });
    },
  });

  const saveDrawsMutation = useMutation({
    mutationFn: ({
      draws,
      gallery,
    }: {
      draws: TournamentDrawMatch[];
      gallery: string[];
    }) => api.tournaments.saveDrawsAndGallery(currentId, draws, gallery),
    onSuccess: () => {
      setDraftDraws(null);
      setDraftGallery(null);
      setNotice("Draws, results & gallery saved.");
      queryClient.invalidateQueries({ queryKey: ["admin-tournaments"] });
    },
  });

  const exportRegistrationsCsv = () => {
    if (registrations.length === 0) return;
    const rows = [
      ["Player", "Phone", "Email", "Category", "Payment", "RegisteredAt"].join(","),
      ...registrations.map((r) =>
        [
          r.playerName,
          r.phone,
          r.email,
          r.category,
          r.paymentStatus,
          formatAdminDate(r.createdAt),
        ]
          .map((v) => csvCell(v))
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `registrations-${currentId}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (user && !permissions?.canManageTournaments) {
    return (
      <AdminShell title="Tournaments" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Manager or Owner access required.
        </div>
      </AdminShell>
    );
  }

  const draws = draftDraws ?? activeItem?.draws ?? [];
  const gallery = draftGallery ?? activeItem?.galleryUrls ?? [];

  return (
    <AdminShell
      title="Tournaments & Draws"
      subtitle="Manage Feathers court events, player registrations, knockout fixtures, results, and photo galleries."
      actions={
        <Button
          type="button"
          variant="accent"
          size="sm"
          onClick={() => {
            setForm({
              id: undefined,
              title: "",
              city: "Bengaluru",
              venue: "",
              startDate: "2027-03-10",
              categories: "Men's Singles, Women's Singles, Open Doubles",
              entryFeeRs: "1200",
              capacity: "96",
              status: "open",
              rules: "BWF 21-point best of 3 scoring. Non-marking shoes mandatory.",
            });
            setEditModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" />
          New Tournament
        </Button>
      }
    >
      <div className="space-y-5 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        {/* Tournament Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {list.map((item) => {
            const active = item.tournament.id === currentId;
            return (
              <div
                key={item.tournament.id}
                onClick={() => {
                  setSelectedId(item.tournament.id);
                  setDraftDraws(null);
                  setDraftGallery(null);
                }}
                className={`admin-card p-4 cursor-pointer transition-colors ${
                  active ? "ring-2 ring-[#FFD60A]" : "hover:bg-[var(--admin-card-subtle)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-[var(--admin-text)] flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span className="truncate">{item.tournament.title}</span>
                  </div>
                  <StatusBadge
                    status={item.tournament.status === "open" ? "published" : "draft"}
                    labelOverride={item.tournament.status}
                  />
                </div>
                <div className="text-xs text-[var(--admin-muted)] mt-1">
                  {formatAdminDate(item.tournament.startDate)} · {item.tournament.city}
                </div>
                <div className="mt-3 flex items-center justify-between text-xs tabular-nums">
                  <span>
                    {item.tournament.registrationsCount} / {item.tournament.capacity} players
                  </span>
                  <button
                    type="button"
                    className="underline font-medium"
                    onClick={(e) => {
                      e.stopPropagation();
                      setForm({
                        id: item.tournament.id,
                        title: item.tournament.title,
                        city: item.tournament.city,
                        venue: item.tournament.venue,
                        startDate: item.tournament.startDate.slice(0, 10),
                        categories: item.tournament.categories.join(", "),
                        entryFeeRs: String(Math.round(item.tournament.entryFeePaise / 100)),
                        capacity: String(item.tournament.capacity),
                        status: item.tournament.status,
                        rules: item.rules,
                      });
                      setEditModalOpen(true);
                    }}
                  >
                    Edit Event
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Event Workspace */}
        {activeItem && (
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{activeItem.tournament.title}</CardTitle>
                <p className="text-xs text-[var(--admin-muted)] mt-0.5">
                  {activeItem.tournament.venue} · Entry {formatRs(activeItem.tournament.entryFeePaise)}
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-1 gap-1">
                {(
                  [
                    ["registrations", `Registrations (${registrations.length})`],
                    ["draws", `Draws & Results (${draws.length})`],
                    ["gallery", `Gallery (${gallery.length})`],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSubTab(k)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      subTab === k ? "bg-[#FFD60A] text-[#111111]" : "text-[var(--admin-muted)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent>
              {subTab === "registrations" && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" size="sm" onClick={exportRegistrationsCsv}>
                      <Download className="w-3.5 h-3.5" />
                      Export Registrations CSV
                    </Button>
                  </div>
                  <div className="overflow-x-auto border border-[var(--admin-border)] rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                        <tr>
                          <th className="py-2.5 px-3">Player</th>
                          <th className="py-2.5 px-3">Contact</th>
                          <th className="py-2.5 px-3">Category</th>
                          <th className="py-2.5 px-3">Fee Status</th>
                          <th className="py-2.5 px-3">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--admin-border)]">
                        {registrations.map((reg) => (
                          <tr key={reg.id}>
                            <td className="py-2.5 px-3 font-semibold">{reg.playerName}</td>
                            <td className="py-2.5 px-3 text-[var(--admin-muted)]">
                              {reg.phone} · {reg.email}
                            </td>
                            <td className="py-2.5 px-3">{reg.category}</td>
                            <td className="py-2.5 px-3">
                              <StatusBadge status={reg.paymentStatus} />
                            </td>
                            <td className="py-2.5 px-3">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => togglePayMutation.mutate(reg.id)}
                              >
                                Toggle Paid
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {subTab === "draws" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDraftDraws([
                          ...draws,
                          {
                            id: `drw-${Date.now()}`,
                            round: "Round of 16",
                            court: "Court 3",
                            playerA: "TBD Player A",
                            playerB: "TBD Player B",
                            score: "Scheduled",
                            winner: null,
                          },
                        ])
                      }
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Fixture Match
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="accent"
                      onClick={() =>
                        saveDrawsMutation.mutate({ draws, gallery })
                      }
                    >
                      Save Draws &amp; Results
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {draws.map((match, idx) => (
                      <div
                        key={match.id}
                        className="grid grid-cols-1 md:grid-cols-6 gap-2 rounded-xl border border-[var(--admin-border)] p-3 text-xs items-center"
                      >
                        <Input
                          aria-label="Round"
                          value={match.round}
                          onChange={(e) =>
                            setDraftDraws(
                              draws.map((d, i) =>
                                i === idx ? { ...d, round: e.target.value } : d
                              )
                            )
                          }
                        />
                        <Input
                          aria-label="Court"
                          value={match.court}
                          onChange={(e) =>
                            setDraftDraws(
                              draws.map((d, i) =>
                                i === idx ? { ...d, court: e.target.value } : d
                              )
                            )
                          }
                        />
                        <Input
                          aria-label="Player A"
                          value={match.playerA}
                          onChange={(e) =>
                            setDraftDraws(
                              draws.map((d, i) =>
                                i === idx ? { ...d, playerA: e.target.value } : d
                              )
                            )
                          }
                        />
                        <Input
                          aria-label="Player B"
                          value={match.playerB}
                          onChange={(e) =>
                            setDraftDraws(
                              draws.map((d, i) =>
                                i === idx ? { ...d, playerB: e.target.value } : d
                              )
                            )
                          }
                        />
                        <Input
                          aria-label="Score"
                          value={match.score}
                          onChange={(e) =>
                            setDraftDraws(
                              draws.map((d, i) =>
                                i === idx ? { ...d, score: e.target.value } : d
                              )
                            )
                          }
                        />
                        <div className="flex gap-1">
                          <Input
                            aria-label="Winner"
                            placeholder="Winner"
                            value={match.winner ?? ""}
                            onChange={(e) =>
                              setDraftDraws(
                                draws.map((d, i) =>
                                  i === idx ? { ...d, winner: e.target.value || null } : d
                                )
                              )
                            }
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setDraftDraws(draws.filter((_, i) => i !== idx))
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {subTab === "gallery" && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Photo URL (e.g. /hero/scene-3.jpg)"
                      value={newPhotoUrl}
                      onChange={(e) => setNewPhotoUrl(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        if (!newPhotoUrl.trim()) return;
                        setDraftGallery([...gallery, newPhotoUrl.trim()]);
                        setNewPhotoUrl("");
                      }}
                    >
                      Add Photo
                    </Button>
                    <Button
                      type="button"
                      variant="accent"
                      onClick={() => saveDrawsMutation.mutate({ draws, gallery })}
                    >
                      Save Gallery
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {gallery.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="rounded-xl border border-[var(--admin-border)] overflow-hidden bg-[var(--admin-card-subtle)]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`Tournament photo ${idx + 1}`} className="h-28 w-full object-cover" />
                        <div className="p-2 flex justify-between items-center text-[11px]">
                          <span className="truncate">{url}</span>
                          <button
                            type="button"
                            className="text-[#DC2626] font-semibold"
                            onClick={() => setDraftGallery(gallery.filter((_, i) => i !== idx))}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <AdminModal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={form.id ? "Edit Tournament" : "Create Tournament"}
      >
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            upsertMutation.mutate();
          }}
        >
          <Input
            required
            placeholder="Tournament Title"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              required
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            />
            <Input
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
            />
          </div>
          <Input
            required
            placeholder="Venue Name"
            value={form.venue}
            onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
          />
          <Input
            required
            placeholder="Categories (comma-separated)"
            value={form.categories}
            onChange={(e) => setForm((p) => ({ ...p, categories: e.target.value }))}
          />
          <div className="grid grid-cols-3 gap-2">
            <Input
              type="number"
              required
              placeholder="Fee Rs"
              value={form.entryFeeRs}
              onChange={(e) => setForm((p) => ({ ...p, entryFeeRs: e.target.value }))}
            />
            <Input
              type="number"
              required
              placeholder="Capacity"
              value={form.capacity}
              onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
            />
            <select
              value={form.status}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  status: e.target.value as "open" | "closed" | "completed",
                }))
              }
              className="h-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-2"
            >
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <textarea
            rows={3}
            placeholder="Rules & reporting guidelines..."
            value={form.rules}
            onChange={(e) => setForm((p) => ({ ...p, rules: e.target.value }))}
            className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-2.5"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Save Tournament
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
