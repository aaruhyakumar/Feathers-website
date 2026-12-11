"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Plus, Save } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { AdminRole } from "@/config/admin";
import type { StoreSettings } from "@/lib/api/types";
import { formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminSettingsPage() {
  const { user, permissions } = useAdminAuth();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<
    "store" | "payments" | "shipping" | "integrations" | "staff"
  >("store");
  const [draft, setDraft] = useState<StoreSettings | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    id: undefined as string | undefined,
    name: "",
    email: "",
    phone: "",
    role: "staff" as AdminRole,
    isActive: true,
    twoFactorEnabled: false,
  });

  const canEdit = Boolean(permissions?.canEditSettings);
  const canManageStaff = Boolean(permissions?.canManageStaff);

  const { data: settingsData, isLoading } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => api.settings.get(),
    enabled: Boolean(user && canEdit),
  });

  const { data: staff = [] } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => api.settings.listStaff(),
    enabled: Boolean(user && canManageStaff),
  });

  const current = draft ?? settingsData;

  const saveMutation = useMutation({
    mutationFn: (next: StoreSettings) => api.settings.update(next),
    onSuccess: () => {
      setDraft(null);
      setNotice("Store configuration saved and audited.");
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-shell-status"] });
    },
  });

  const staffMutation = useMutation({
    mutationFn: () => api.settings.upsertStaff(staffForm),
    onSuccess: (u) => {
      setStaffModalOpen(false);
      setNotice(`Saved staff account: ${u.name} (${u.role}).`);
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
    },
  });

  const testInt = async (target: "gateway" | "courier" | "billing") => {
    const res = await api.settings.testIntegration(target);
    setNotice(`${res.message} (${res.latencyMs}ms)`);
  };

  if (user && !canEdit) {
    return (
      <AdminShell title="Settings" subtitle="Owner access is required for tax, payments, and staff settings.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Permission denied: Settings are restricted to Owner accounts per RBAC policy.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Store Settings & Staff"
      subtitle="Configure GSTIN & HSN rules, COD thresholds, notification templates, integrations, and staff accounts."
      actions={
        current && tab !== "staff" ? (
          <Button
            type="button"
            variant="accent"
            size="sm"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate(current)}
          >
            <Save className="w-4 h-4" />
            Save Settings
          </Button>
        ) : tab === "staff" && canManageStaff ? (
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => {
              setStaffForm({
                id: undefined,
                name: "",
                email: "",
                phone: "",
                role: "staff",
                isActive: true,
                twoFactorEnabled: false,
              });
              setStaffModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Add Staff Member
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-5 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-1 w-fit">
          {(
            [
              ["store", "Store & HSN Tax"],
              ["payments", "Payments & COD"],
              ["shipping", "Shipping & Templates"],
              ["integrations", "Integrations"],
              ["staff", "Staff & Roles"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === k ? "bg-[#FFD60A] text-[#111111]" : "text-[var(--admin-muted)]"
                }`}
            >
              {label}
            </button>
          ))}
        </div>

        {isLoading || !current ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : (
          <>
            {tab === "store" && (
              <div className="space-y-5">
                <Card>
                  <CardHeader>
                    <CardTitle>Legal Entity &amp; GSTIN</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-semibold mb-1">Store Name</label>
                      <Input
                        value={current.storeName}
                        onChange={(e) => setDraft({ ...current, storeName: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">GSTIN</label>
                      <Input
                        value={current.gstin}
                        onChange={(e) => setDraft({ ...current, gstin: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Home State (Place of Supply)</label>
                      <Input
                        value={current.state}
                        onChange={(e) => setDraft({ ...current, state: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Support Phone</label>
                      <Input
                        value={current.supportPhone}
                        onChange={(e) => setDraft({ ...current, supportPhone: e.target.value })}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-semibold mb-1">Registered Address</label>
                      <Input
                        value={current.address}
                        onChange={(e) => setDraft({ ...current, address: e.target.value })}
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Tax &amp; HSN Rate Table</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {current.hsnRates.map((h, idx) => (
                      <div key={h.hsnCode} className="grid grid-cols-12 gap-3 items-center">
                        <Input
                          className="col-span-3 font-mono"
                          value={h.hsnCode}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              hsnRates: current.hsnRates.map((r, i) =>
                                i === idx ? { ...r, hsnCode: e.target.value } : r
                              ),
                            })
                          }
                        />
                        <Input
                          className="col-span-6"
                          value={h.description}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              hsnRates: current.hsnRates.map((r, i) =>
                                i === idx ? { ...r, description: e.target.value } : r
                              ),
                            })
                          }
                        />
                        <select
                          className="col-span-3 h-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-2"
                          value={h.gstRateBps}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              hsnRates: current.hsnRates.map((r, i) =>
                                i === idx ? { ...r, gstRateBps: Number(e.target.value) } : r
                              ),
                            })
                          }
                        >
                          <option value={0}>0%</option>
                          <option value={500}>5%</option>
                          <option value={1200}>12%</option>
                          <option value={1800}>18%</option>
                          <option value={2800}>28%</option>
                        </select>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}

            {tab === "payments" && (
              <Card>
                <CardHeader>
                  <CardTitle>Payment Gateways &amp; Cash on Delivery Switch</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {(
                      [
                        ["upiEnabled", "UPI Payments"],
                        ["netbankingEnabled", "Net Banking"],
                        ["cardEnabled", "Cards"],
                        ["codEnabled", "Cash on Delivery (COD)"],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 rounded-xl border border-[var(--admin-border)] p-3 cursor-pointer font-semibold"
                      >
                        <input
                          type="checkbox"
                          checked={current.payments[key]}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              payments: { ...current.payments, [key]: e.target.checked },
                            })
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">
                        COD Max Order Value (Paise · {formatRs(current.payments.codMaxOrderPaise)})
                      </label>
                      <Input
                        type="number"
                        value={current.payments.codMaxOrderPaise}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            payments: {
                              ...current.payments,
                              codMaxOrderPaise: Number(e.target.value) || 0,
                            },
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">COD Eligible PIN Prefixes</label>
                      <Input
                        value={current.payments.codAllowedPinPrefixes}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            payments: {
                              ...current.payments,
                              codAllowedPinPrefixes: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {tab === "shipping" && (
              <Card>
                <CardHeader>
                  <CardTitle>Shipping Rules &amp; Notification Templates</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-semibold mb-1">Free Shipping Over (Paise)</label>
                      <Input
                        type="number"
                        value={current.shipping.freeShippingThresholdPaise}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            shipping: {
                              ...current.shipping,
                              freeShippingThresholdPaise: Number(e.target.value) || 0,
                            },
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Flat Fee (Paise)</label>
                      <Input
                        type="number"
                        value={current.shipping.standardFeePaise}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            shipping: {
                              ...current.shipping,
                              standardFeePaise: Number(e.target.value) || 0,
                            },
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Local Same-Day PIN Range</label>
                      <Input
                        value={current.shipping.localDeliveryPincodes}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            shipping: {
                              ...current.shipping,
                              localDeliveryPincodes: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">Order Placed SMS Template</label>
                    <Input
                      value={current.templates.orderPlacedSms}
                      onChange={(e) =>
                        setDraft({
                          ...current,
                          templates: { ...current.templates, orderPlacedSms: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Shipped WhatsApp Template</label>
                    <Input
                      value={current.templates.shippedWhatsapp}
                      onChange={(e) =>
                        setDraft({
                          ...current,
                          templates: { ...current.templates, shippedWhatsapp: e.target.value },
                        })
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {tab === "integrations" && (
              <Card>
                <CardHeader>
                  <CardTitle>Connected Services &amp; Connection Diagnostics</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
                      <div className="font-semibold">Payment Gateway</div>
                      <select
                        value={current.integrations.gatewayProvider}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            integrations: {
                              ...current.integrations,
                              gatewayProvider: e.target.value as StoreSettings["integrations"]["gatewayProvider"],
                            },
                          })
                        }
                        className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-2"
                      >
                        <option value="Razorpay">Razorpay</option>
                        <option value="Cashfree">Cashfree</option>
                        <option value="PayU">PayU</option>
                      </select>
                      <Button type="button" size="sm" variant="outline" onClick={() => testInt("gateway")}>
                        <Activity className="w-3.5 h-3.5" />
                        Test Webhook
                      </Button>
                    </div>

                    <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
                      <div className="font-semibold">Courier Aggregator</div>
                      <select
                        value={current.integrations.courierProvider}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            integrations: {
                              ...current.integrations,
                              courierProvider: e.target.value as StoreSettings["integrations"]["courierProvider"],
                            },
                          })
                        }
                        className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-2"
                      >
                        <option value="Delhivery">Delhivery</option>
                        <option value="Shiprocket">Shiprocket</option>
                      </select>
                      <Button type="button" size="sm" variant="outline" onClick={() => testInt("courier")}>
                        <Activity className="w-3.5 h-3.5" />
                        Test Serviceability
                      </Button>
                    </div>

                    <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
                      <div className="font-semibold">Billing Sync Architecture</div>
                      <select
                        value={current.integrations.billingMode}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            integrations: {
                              ...current.integrations,
                              billingMode: e.target.value as StoreSettings["integrations"]["billingMode"],
                            },
                          })
                        }
                        className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-2"
                      >
                        <option value="Case A · Live API">Case A · Live API</option>
                        <option value="Case B1 · Allocated Online Stock">Case B1 · Allocated Online Stock</option>
                        <option value="Case C · In-House POS & GST">Case C · In-House POS & GST</option>
                      </select>
                      <Button type="button" size="sm" variant="outline" onClick={() => testInt("billing")}>
                        <Activity className="w-3.5 h-3.5" />
                        Test Billing Connector
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {tab === "staff" && canManageStaff && (
              <Card>
                <CardHeader>
                  <CardTitle>Staff Accounts &amp; Role Assignments</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4">Staff Member</th>
                        <th className="py-2.5 px-4">Email</th>
                        <th className="py-2.5 px-4">Role</th>
                        <th className="py-2.5 px-4">2FA</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)]">
                      {staff.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2.5 px-4 font-semibold">{m.name}</td>
                          <td className="py-2.5 px-4 text-[var(--admin-muted)]">{m.email}</td>
                          <td className="py-2.5 px-4 uppercase font-semibold">{m.role}</td>
                          <td className="py-2.5 px-4">{m.twoFactorEnabled ? "Enabled" : "Off"}</td>
                          <td className="py-2.5 px-4">
                            <StatusBadge
                              status={m.isActive ? "paid" : "archived"}
                              labelOverride={m.isActive ? "Active" : "Locked"}
                            />
                          </td>
                          <td className="py-2.5 px-4">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setStaffForm({
                                  id: m.id,
                                  name: m.name,
                                  email: m.email,
                                  phone: m.phone,
                                  role: m.role,
                                  isActive: m.isActive,
                                  twoFactorEnabled: m.twoFactorEnabled,
                                });
                                setStaffModalOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>

      <AdminModal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title={staffForm.id ? "Edit Staff Member" : "Invite Staff Member"}
      >
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            staffMutation.mutate();
          }}
        >
          <Input
            required
            placeholder="Full Name"
            value={staffForm.name}
            onChange={(e) => setStaffForm((p) => ({ ...p, name: e.target.value }))}
          />
          <Input
            required
            type="email"
            placeholder="Work Email"
            value={staffForm.email}
            onChange={(e) => setStaffForm((p) => ({ ...p, email: e.target.value }))}
          />
          <Input
            required
            placeholder="Mobile"
            value={staffForm.phone}
            onChange={(e) => setStaffForm((p) => ({ ...p, phone: e.target.value }))}
          />
          <select
            value={staffForm.role}
            onChange={(e) =>
              setStaffForm((p) => ({ ...p, role: e.target.value as AdminRole }))
            }
            className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3"
          >
            <option value="owner">Owner (Full Access + 2FA)</option>
            <option value="manager">Manager</option>
            <option value="staff">Staff (Orders, Packing, Stock)</option>
            <option value="viewer">Viewer (Reports Only)</option>
          </select>
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={staffForm.isActive}
              onChange={(e) => setStaffForm((p) => ({ ...p, isActive: e.target.checked }))}
            />
            Account Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setStaffModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Save Staff Account
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
