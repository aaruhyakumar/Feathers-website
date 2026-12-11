"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Trash2, CheckCircle2, ShieldCheck } from "lucide-react";
import { useMotionContext } from "@/providers/MotionProvider";
import { formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";

interface CheckoutOptions {
  codEnabled: boolean;
  codMaxOrderPaise: number;
  codEligibleForPincode: boolean;
  freeShippingThresholdPaise: number;
  defaultShippingPaise: number;
  estimatedDays: string;
}

interface PlacedOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: "upi" | "netbanking" | "card" | "cod";
  paymentStatus: string;
  totalPaise: number;
  gstPaise: number;
  shippingPaise: number;
  discountPaise: number;
}

export default function CartCheckoutPage() {
  const { bagItems, updateBagQuantity, removeFromBag, clearBag } =
    useMotionContext();

  const [options, setOptions] = useState<CheckoutOptions>({
    codEnabled: true,
    codMaxOrderPaise: 1500000,
    codEligibleForPincode: true,
    freeShippingThresholdPaise: 499900,
    defaultShippingPaise: 14900,
    estimatedDays: "3–5",
  });

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountPaise: number;
    description?: string;
  } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  // Customer & Address
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [gstin, setGstin] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "upi" | "netbanking" | "card" | "cod"
  >("upi");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [gatewayBusy, setGatewayBusy] = useState(false);

  const itemsTotalPaise = useMemo(
    () =>
      bagItems.reduce((sum, item) => sum + item.price * 100 * item.quantity, 0),
    [bagItems]
  );

  const discountPaise = appliedCoupon?.discountPaise ?? 0;
  const discountedTotalPaise = Math.max(0, itemsTotalPaise - discountPaise);
  const shippingPaise =
    bagItems.length === 0
      ? 0
      : discountedTotalPaise >= options.freeShippingThresholdPaise
      ? 0
      : options.defaultShippingPaise;
  const grandTotalPaise = discountedTotalPaise + shippingPaise;
  const remainingForFreeShip = Math.max(
    0,
    options.freeShippingThresholdPaise - discountedTotalPaise
  );

  useEffect(() => {
    const cleanPin = /^\d{6}$/.test(pincode.trim()) ? pincode.trim() : "";
    fetch(`/api/checkout/options?pincode=${encodeURIComponent(cleanPin)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) setOptions(json);
      })
      .catch(() => {});
  }, [pincode]);

  const codAllowedForOrder =
    options.codEnabled &&
    options.codEligibleForPincode &&
    (options.codMaxOrderPaise === 0 ||
      grandTotalPaise <= options.codMaxOrderPaise);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || bagItems.length === 0) return;
    setCouponMsg(null);
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: couponInput.trim(),
        items: bagItems.map((i) => ({
          slug: i.slug,
          sku: i.sku,
          quantity: i.quantity,
        })),
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.valid) {
      setAppliedCoupon(null);
      setCouponMsg(json.error || "Coupon not applicable.");
      return;
    }
    setAppliedCoupon({
      code: json.code,
      discountPaise: json.discountPaise,
      description: json.description,
    });
    setCouponMsg(`Applied ${json.code}: -${formatINR(Math.round(json.discountPaise / 100))}`);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bagItems.length === 0) return;
    setError(null);
    setSubmitting(true);

    try {
      const idempotencyKey = `chk_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          customerName: fullName,
          customerEmail: email,
          customerPhone: phone,
          paymentMethod,
          couponCode: appliedCoupon?.code,
          shippingAddress: {
            fullName,
            phone,
            line1,
            city,
            state: stateName,
            pincode,
            gstin: gstin.trim() || undefined,
          },
          items: bagItems.map((i) => ({
            sku: i.sku,
            slug: i.slug,
            colour: i.colour,
            size: i.size,
            quantity: i.quantity,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Checkout failed.");
        setSubmitting(false);
        return;
      }
      setPlacedOrder(json.order);
      if (paymentMethod === "cod") {
        clearBag();
      }
    } catch {
      setError("Network error during checkout.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGatewaySimulate = async (
    event: "payment.captured" | "payment.failed"
  ) => {
    if (!placedOrder) return;
    setGatewayBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/webhooks/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-feathers-sandbox": "1",
        },
        body: JSON.stringify({
          event,
          orderNumber: placedOrder.orderNumber,
          paymentId: `pay_${placedOrder.paymentMethod}_${Date.now()}`,
          amountPaise: placedOrder.totalPaise,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gateway webhook failed.");
        return;
      }
      setPlacedOrder(json.order);
      if (event === "payment.captured") {
        clearBag();
      }
    } finally {
      setGatewayBusy(false);
    }
  };

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <div className="site-container">
        <div className="border-b border-black pb-6 mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="type-label block mb-2">
              CHECKOUT · SERVER-VERIFIED PRICING &amp; GST
            </span>
            <h1 className="type-display uppercase">YOUR BAG</h1>
          </div>
          <TransitionLink href="/search" className="type-label link-underline">
            Continue Shopping →
          </TransitionLink>
        </div>

        {/* Order Confirmation / Gateway Authorization State */}
        {placedOrder ? (
          <div className="max-w-2xl mx-auto border border-black p-8 space-y-6">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6" />
              <div>
                <span className="type-label block">
                  ORDER {placedOrder.orderNumber}
                </span>
                <h2 className="type-heading text-[28px]">
                  {placedOrder.status === "paid"
                    ? "Payment Confirmed"
                    : placedOrder.status === "payment_failed"
                    ? "Payment Failed — Stock Released"
                    : placedOrder.paymentMethod === "cod"
                    ? "COD Order Placed"
                    : "Complete Online Payment"}
                </h2>
              </div>
            </div>

            <div className="border border-black/20 p-4 text-sm font-mono space-y-1.5">
              <div className="flex justify-between">
                <span>Order Status</span>
                <span className="uppercase">{placedOrder.status.replace("_", " ")}</span>
              </div>
              <div className="flex justify-between">
                <span>Payment Method</span>
                <span className="uppercase">
                  {placedOrder.paymentMethod} ({placedOrder.paymentStatus})
                </span>
              </div>
              <div className="flex justify-between">
                <span>Included GST</span>
                <span>{formatINR(Math.round(placedOrder.gstPaise / 100))}</span>
              </div>
              <div className="flex justify-between font-semibold pt-2 border-t border-black/15">
                <span>Total Amount</span>
                <span>{formatINR(Math.round(placedOrder.totalPaise / 100))}</span>
              </div>
            </div>

            {placedOrder.status === "pending_payment" &&
              placedOrder.paymentMethod !== "cod" && (
                <div className="border border-black p-5 space-y-4 bg-black/[0.02]">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase">
                    <ShieldCheck className="w-4 h-4" />
                    Sandbox Payment Gateway ({placedOrder.paymentMethod.toUpperCase()})
                  </div>
                  <p className="text-sm text-black/75">
                    Stock is reserved for 15 minutes. Trigger the signed
                    payment webhook to confirm or fail the transaction:
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={gatewayBusy}
                      onClick={() => handleGatewaySimulate("payment.captured")}
                      className="btn-solid-black px-6 py-3 type-label"
                    >
                      {gatewayBusy ? "Verifying..." : "Authorize & Capture Payment"}
                    </button>
                    <button
                      type="button"
                      disabled={gatewayBusy}
                      onClick={() => handleGatewaySimulate("payment.failed")}
                      className="px-6 py-3 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
                    >
                      Simulate Failed Payment
                    </button>
                  </div>
                </div>
              )}

            <div className="flex flex-wrap gap-4 pt-2">
              <TransitionLink
                href={`/account?order=${encodeURIComponent(placedOrder.orderNumber)}&contact=${encodeURIComponent(email)}`}
                className="btn-solid-black px-6 py-3 type-label"
              >
                Track Order &amp; Invoice
              </TransitionLink>
              <TransitionLink
                href="/"
                className="px-6 py-3 rounded-full border border-black type-label"
              >
                Back to Storefront
              </TransitionLink>
            </div>
          </div>
        ) : bagItems.length === 0 ? (
          <div className="border border-black rounded-[28px] p-12 text-center space-y-4">
            <p className="type-heading text-[28px]">YOUR BAG IS EMPTY</p>
            <p className="type-body text-black/70">
              Explore tournament racquets, court footwear, and bags.
            </p>
            <TransitionLink
              href="/search"
              className="btn-solid-black px-7 py-3.5 type-label inline-flex"
            >
              Browse Catalogue
            </TransitionLink>
          </div>
        ) : (
          <div className="grid grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left Bag Items & Coupon */}
            <div className="col-span-12 lg:col-span-7 space-y-6">
              {/* Free shipping bar */}
              <div className="border border-black p-4 text-xs font-mono">
                {remainingForFreeShip === 0 ? (
                  <span>FREE INSURED COURT SHIPPING UNLOCKED</span>
                ) : (
                  <span>
                    ADD{" "}
                    {formatINR(Math.round(remainingForFreeShip / 100))} MORE FOR
                    FREE SHIPPING (ORDERS{" "}
                    {formatINR(
                      Math.round(options.freeShippingThresholdPaise / 100)
                    )}
                    +)
                  </span>
                )}
              </div>

              <div className="divide-y divide-black border border-black">
                {bagItems.map((item, idx) => (
                  <div
                    key={`${item.slug}-${item.colour}-${item.size}`}
                    className="p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <span className="type-label text-black/60 block">
                        {item.brand} {item.sku ? `· ${item.sku}` : ""}
                      </span>
                      <h2 className="font-semibold text-lg">{item.name}</h2>
                      <p className="text-xs font-mono text-black/70">
                        {item.colour} · {item.size} · {formatINR(item.price)} each
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="flex items-center border border-black rounded-full px-3 py-1.5 gap-3">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() =>
                            updateBagQuantity(idx, item.quantity - 1)
                          }
                        >
                          <Minus size={13} />
                        </button>
                        <span className="font-mono text-xs tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() =>
                            updateBagQuantity(idx, item.quantity + 1)
                          }
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      <span className="font-mono font-semibold tabular-nums min-w-[80px] text-right">
                        {formatINR(item.price * item.quantity)}
                      </span>

                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeFromBag(idx)}
                        className="p-2 border border-black/25 hover:border-black"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon Box */}
              <div className="border border-black p-5 space-y-2">
                <span className="type-label block">
                  Apply Offer Code (Try WELCOME10 or COURT500)
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="ENTER COUPON CODE"
                    className="flex-1 border border-black px-3.5 py-2 text-xs font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-5 py-2 bg-black text-white type-label"
                  >
                    Apply
                  </button>
                </div>
                {couponMsg && (
                  <p className="text-xs font-mono text-black/80">{couponMsg}</p>
                )}
              </div>
            </div>

            {/* Right Address & Payment Form */}
            <form
              onSubmit={handlePlaceOrder}
              className="col-span-12 lg:col-span-5 border border-black p-6 space-y-5"
            >
              <h2 className="font-mono text-xs uppercase tracking-[0.12em] font-semibold pb-3 border-b border-black">
                Shipping, GST &amp; Payment
              </h2>

              {error && (
                <div
                  role="alert"
                  className="bg-black text-white px-4 py-3 text-xs font-mono"
                >
                  {error}
                </div>
              )}

              <div className="space-y-3 text-sm">
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full border border-black px-3.5 py-2.5"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email for Invoice *"
                    className="w-full border border-black px-3.5 py-2.5"
                  />
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone (+91) *"
                    className="w-full border border-black px-3.5 py-2.5 font-mono"
                  />
                </div>
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="Street Address / Flat / Building *"
                  className="w-full border border-black px-3.5 py-2.5"
                />
                <div className="grid grid-cols-3 gap-3">
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City *"
                    className="w-full border border-black px-3.5 py-2.5"
                  />
                  <input
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State *"
                    className="w-full border border-black px-3.5 py-2.5"
                  />
                  <input
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="PIN *"
                    className="w-full border border-black px-3.5 py-2.5 font-mono"
                  />
                </div>
                <input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="Optional Business GSTIN (for B2B Tax Invoice)"
                  className="w-full border border-black/40 px-3.5 py-2 font-mono text-xs"
                />
              </div>

              {/* Payment Methods */}
              <div className="space-y-2">
                <span className="type-label block">Payment Method</span>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  {(["upi", "netbanking", "card", "cod"] as const).map((m) => {
                    const disabled = m === "cod" && !codAllowedForOrder;
                    return (
                      <button
                        key={m}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPaymentMethod(m)}
                        className={`py-2.5 px-3 border uppercase text-left transition-colors ${
                          disabled
                            ? "border-black/20 text-black/35 cursor-not-allowed"
                            : paymentMethod === m
                            ? "bg-black text-white border-black"
                            : "bg-white text-black border-black"
                        }`}
                      >
                        {m === "upi"
                          ? "UPI Instant"
                          : m === "netbanking"
                          ? "Net Banking"
                          : m === "card"
                          ? "Card"
                          : disabled
                          ? "COD Unavailable"
                          : "Cash on Delivery"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Order Totals */}
              <div className="border-t border-black pt-4 space-y-1.5 text-xs font-mono">
                <div className="flex justify-between">
                  <span>Items Total (Incl. GST)</span>
                  <span>{formatINR(Math.round(itemsTotalPaise / 100))}</span>
                </div>
                {discountPaise > 0 && (
                  <div className="flex justify-between">
                    <span>Coupon ({appliedCoupon?.code})</span>
                    <span>-{formatINR(Math.round(discountPaise / 100))}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping ({options.estimatedDays} days)</span>
                  <span>
                    {shippingPaise === 0
                      ? "FREE"
                      : formatINR(Math.round(shippingPaise / 100))}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-sm pt-2 border-t border-black/20">
                  <span>Payable Total</span>
                  <span>{formatINR(Math.round(grandTotalPaise / 100))}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-solid-black py-3.5 type-label"
              >
                {submitting
                  ? "Reserving Stock..."
                  : paymentMethod === "cod"
                  ? "Place COD Order"
                  : "Proceed to Pay"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
