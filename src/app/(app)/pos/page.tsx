"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Barcode,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { ThermalReceiptPreview } from "@/components/shared/thermal-receipt-preview";
import { formatDateTimeWIB, formatRupiah } from "@/lib/format";

interface PosUnit {
  id: string;
  unitCode: string;
  unitName: string;
  barcode: string | null;
  conversionFactor: number;
  sellPrice: number;
  wholesalePrice: number | null;
  wholesaleMinQty: number | null;
  isDefaultSale: boolean;
}

interface PosProduct {
  id: string;
  sku: string;
  name: string;
  category: { id: string; name: string };
  baseUnit: { id: string; code: string; name: string };
  currentStock: number;
  minStock: number;
  isWeighable: boolean;
  units: PosUnit[];
}

interface PosCategory {
  id: string;
  name: string;
}

interface ActiveShift {
  id: string;
  openingCash: number;
  expectedCash: number;
  status: "OPEN" | "CLOSED";
  openedAt: string;
}

interface CartItem {
  key: string;
  product: PosProduct;
  unit: PosUnit;
  qty: number;
}

interface CompletedSaleReceipt {
  id: string;
  receiptNumber: string;
  status: string;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  remainingDebt: number;
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    unitName: string;
    qty: number;
    unitPrice: number;
    subtotal: number;
  }>;
  payments: Array<{ method: string; amount: number }>;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function PosPage() {
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [categories, setCategories] = useState<PosCategory[]>([]);
  const [activeShift, setActiveShift] = useState<ActiveShift | null>(null);
  const [cashierName, setCashierName] = useState("Kasir");
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "QRIS" | "TRANSFER">("CASH");
  const [cashReceived, setCashReceived] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());

  const [openingCashInput, setOpeningCashInput] = useState("300000");
  const [openingShift, setOpeningShift] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedReceipt, setCompletedReceipt] = useState<CompletedSaleReceipt | null>(null);

  const loadPosData = useCallback(async () => {
    const [prodRes, shiftRes, sessionRes] = await Promise.all([
      fetch("/api/pos/products"),
      fetch("/api/pos/shifts"),
      fetch("/api/pos/session"),
    ]);

    if (prodRes.ok) {
      const pData = await prodRes.json();
      setProducts(pData.products ?? []);
      setCategories(pData.categories ?? []);
    }
    if (shiftRes.ok) {
      const sData = await shiftRes.json();
      setActiveShift(sData.shift ?? null);
    }
    if (sessionRes.ok) {
      const uData = await sessionRes.json();
      if (uData.user?.name) setCashierName(uData.user.name);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/pos/products").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/pos/shifts").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/pos/session").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([pData, sData, uData]) => {
        if (cancelled) return;
        if (pData) {
          setProducts(pData.products ?? []);
          setCategories(pData.categories ?? []);
        }
        if (sData) {
          setActiveShift(sData.shift ?? null);
        }
        if (uData?.user?.name) {
          setCashierName(uData.user.name);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === "ALL" || p.category.id === selectedCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.units.some((u) => (u.barcode ?? "").toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [products, search, selectedCategory]);

  function getEffectiveUnitPrice(unit: PosUnit, qty: number): number {
    if (unit.wholesalePrice !== null && unit.wholesaleMinQty !== null && qty >= unit.wholesaleMinQty) {
      return unit.wholesalePrice;
    }
    return unit.sellPrice;
  }

  function addToCart(product: PosProduct, unit: PosUnit) {
    setErrorMsg(null);
    const key = `${product.id}:${unit.id}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { key, product, unit, qty: 1 }];
    });
  }

  function handleBarcodeEnter(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    const q = search.trim().toLowerCase();
    if (!q) return;

    for (const p of products) {
      const exactUnit = p.units.find((u) => (u.barcode ?? "").toLowerCase() === q);
      if (exactUnit) {
        e.preventDefault();
        addToCart(p, exactUnit);
        setSearch("");
        return;
      }
      if (p.sku.toLowerCase() === q && p.units[0]) {
        e.preventDefault();
        addToCart(p, p.units[0]);
        setSearch("");
        return;
      }
    }
  }

  function updateQty(key: string, nextQty: number) {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.key !== key));
      return;
    }
    setCart((prev) => prev.map((c) => (c.key === key ? { ...c, qty: nextQty } : c)));
  }

  const subtotal = cart.reduce((sum, item) => {
    const price = getEffectiveUnitPrice(item.unit, item.qty);
    return sum + Math.round(price * item.qty);
  }, 0);

  const discountAmount = Math.max(0, Math.min(subtotal, Number(discountInput) || 0));
  const totalAmount = Math.max(0, subtotal - discountAmount);
  const paidNum = paymentMethod === "CASH" ? Number(cashReceived) || 0 : totalAmount;
  const changeAmount = paymentMethod === "CASH" ? Math.max(0, paidNum - totalAmount) : 0;

  async function handleOpenShift() {
    setErrorMsg(null);
    setOpeningShift(true);
    try {
      const res = await fetch("/api/pos/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openingCash: Number(openingCashInput) || 0 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Gagal membuka shift.");
        return;
      }
      setActiveShift(data.shift);
    } finally {
      setOpeningShift(false);
    }
  }

  async function handleCheckout() {
    if (cart.length === 0) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/pos/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          shiftId: activeShift?.id,
          discountAmount,
          paymentMethod,
          paidAmount: paidNum,
          items: cart.map((c) => ({
            productUnitId: c.unit.id,
            qty: c.qty,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Transaksi gagal diproses.");
        return;
      }

      setCompletedReceipt(data.sale);
      setCart([]);
      setDiscountInput("0");
      setCashReceived("");
      setIdempotencyKey(createIdempotencyKey());
      await loadPosData();
    } catch {
      setErrorMsg("Gagal menghubungi server saat memproses transaksi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Terminal Kasir (POS)"
        description="Transaksi penjualan real-time terhubung PostgreSQL: validasi harga server, stok atomik, dan invoice unik."
        showSimulationBadge={false}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeShift ? (
              <Badge className="gap-1.5 border border-emerald-200 bg-emerald-50 text-emerald-700">
                <Clock className="size-3.5" />
                Shift Aktif • Kas Diharapkan: {formatRupiah(activeShift.expectedCash)}
              </Badge>
            ) : (
              <Badge className="gap-1.5 border border-amber-200 bg-amber-50 text-amber-800">
                Shift Belum Dibuka
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => void loadPosData()}
            >
              <RefreshCw className="size-3.5" />
              Segarkan Stok
            </Button>
          </div>
        }
      />

      {!loading && !activeShift && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-amber-900">
              <strong>Shift kasir belum aktif.</strong> Buka shift dengan memasukkan modal awal laci
              sebelum memproses pembayaran.
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                value={openingCashInput}
                onChange={(e) => setOpeningCashInput(e.target.value)}
                className="h-9 w-36 bg-white tabular-nums"
                placeholder="Kas awal"
              />
              <Button
                type="button"
                size="sm"
                disabled={openingShift}
                onClick={handleOpenShift}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {openingShift ? "Membuka..." : "Buka Shift Sekarang"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {errorMsg && (
        <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
          <AlertCircle className="size-4" />
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Product Search & Catalog */}
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="space-y-3 p-4">
              <div className="relative">
                <Barcode className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-blue-600" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleBarcodeEnter}
                  placeholder="Scan barcode (Enter) atau cari nama barang / SKU..."
                  className="h-11 border-blue-200 bg-blue-50/30 pr-10 pl-10 text-sm focus-visible:border-blue-500"
                />
                <Search className="absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant={selectedCategory === "ALL" ? "default" : "outline"}
                  className={
                    selectedCategory === "ALL"
                      ? "bg-blue-600 text-white"
                      : "border-slate-200 text-slate-600"
                  }
                  onClick={() => setSelectedCategory("ALL")}
                >
                  Semua Kategori
                </Button>
                {categories.map((cat) => (
                  <Button
                    key={cat.id}
                    type="button"
                    size="xs"
                    variant={selectedCategory === cat.id ? "default" : "outline"}
                    className={
                      selectedCategory === cat.id
                        ? "bg-blue-600 text-white"
                        : "border-slate-200 text-slate-600"
                    }
                    onClick={() => setSelectedCategory(cat.id)}
                  >
                    {cat.name}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <Card className="border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Memuat katalog produk dari PostgreSQL...
            </Card>
          ) : filteredProducts.length === 0 ? (
            <Card className="border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Produk tidak ditemukan.
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const isLow = product.currentStock <= product.minStock;
                const outOfStock = product.currentStock <= 0;
                return (
                  <Card
                    key={product.id}
                    className="border-slate-200 bg-white shadow-xs transition-all hover:border-blue-300 hover:shadow-md"
                  >
                    <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[10px] font-medium text-slate-400">
                            {product.sku}
                          </span>
                          <Badge
                            variant="outline"
                            className={
                              outOfStock
                                ? "border-rose-200 bg-rose-50 text-rose-700 text-[10px]"
                                : isLow
                                ? "border-amber-200 bg-amber-50 text-amber-700 text-[10px]"
                                : "border-blue-100 bg-blue-50 text-blue-700 text-[10px]"
                            }
                          >
                            Stok: {product.currentStock} {product.baseUnit.code}
                          </Badge>
                        </div>
                        <h3 className="line-clamp-2 text-sm font-semibold text-slate-900">
                          {product.name}
                        </h3>
                        <div className="text-[11px] text-slate-500">
                          {product.category.name}
                        </div>
                      </div>

                      <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                        {product.units.map((unit) => (
                          <button
                            key={unit.id}
                            type="button"
                            disabled={outOfStock}
                            onClick={() => addToCart(product, unit)}
                            className="flex w-full items-center justify-between rounded-lg border border-blue-100 bg-blue-50/50 px-2.5 py-1.5 text-left text-xs transition-colors hover:border-blue-400 hover:bg-blue-100/70 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <div>
                              <div className="font-medium text-slate-800">
                                {unit.unitName}
                              </div>
                              {unit.wholesalePrice !== null && unit.wholesaleMinQty !== null && (
                                <div className="text-[10px] text-blue-600">
                                  Grosir ≥{unit.wholesaleMinQty}: {formatRupiah(unit.wholesalePrice)}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 font-bold text-blue-700 tabular-nums">
                              {formatRupiah(unit.sellPrice)}
                              <Plus className="size-3.5" />
                            </div>
                          </button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Cart & Checkout */}
        <div className="lg:col-span-5 xl:col-span-4">
          <Card className="sticky top-20 border-blue-200 bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-blue-50/50 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <ShoppingCart className="size-4 text-blue-600" />
                  Keranjang Belanja
                </CardTitle>
                <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                  DB Live
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-4">
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-400">
                  Keranjang kosong. Scan barcode atau klik satuan barang di kiri.
                </div>
              ) : (
                <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {cart.map((item) => {
                    const price = getEffectiveUnitPrice(item.unit, item.qty);
                    const isWholesale = price !== item.unit.sellPrice;
                    return (
                      <div
                        key={item.key}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">
                              {item.product.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {item.unit.unitName} • {formatRupiah(price)}
                              {isWholesale && (
                                <span className="ml-1 rounded bg-blue-100 px-1 text-[10px] font-semibold text-blue-700">
                                  Grosir
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => updateQty(item.key, 0)}
                            className="text-slate-400 hover:text-rose-600"
                            aria-label="Hapus item"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-xs"
                              onClick={() =>
                                updateQty(
                                  item.key,
                                  Number(
                                    (item.qty - (item.product.isWeighable ? 0.5 : 1)).toFixed(3)
                                  )
                                )
                              }
                            >
                              <Minus className="size-3" />
                            </Button>
                            <Input
                              type="number"
                              step={item.product.isWeighable ? "0.1" : "1"}
                              value={item.qty}
                              onChange={(e) => updateQty(item.key, Number(e.target.value) || 0)}
                              className="h-6 w-16 text-center text-xs tabular-nums"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-xs"
                              onClick={() =>
                                updateQty(
                                  item.key,
                                  Number(
                                    (item.qty + (item.product.isWeighable ? 0.5 : 1)).toFixed(3)
                                  )
                                )
                              }
                            >
                              <Plus className="size-3" />
                            </Button>
                          </div>
                          <span className="font-bold text-slate-900 tabular-nums">
                            {formatRupiah(Math.round(price * item.qty))}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Diskon Transaksi (Rp)</Label>
                    <Input
                      type="number"
                      min="0"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      className="h-9 tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Metode Bayar</Label>
                    <div className="grid grid-cols-3 gap-1">
                      {(["CASH", "QRIS", "TRANSFER"] as const).map((m) => (
                        <Button
                          key={m}
                          type="button"
                          size="xs"
                          variant={paymentMethod === m ? "default" : "outline"}
                          className={
                            paymentMethod === m
                              ? "h-9 bg-blue-600 text-white"
                              : "h-9 border-slate-200 text-slate-700"
                          }
                          onClick={() => setPaymentMethod(m)}
                        >
                          {m === "CASH" ? "Tunai" : m}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>

                {paymentMethod === "CASH" && (
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Uang Tunai Diterima (Rp)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={cashReceived}
                        onChange={(e) => setCashReceived(e.target.value)}
                        placeholder={String(totalAmount)}
                        className="h-9 tabular-nums"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => setCashReceived(String(totalAmount))}
                      >
                        Uang Pas
                      </Button>
                      {[50000, 100000, 200000].map((nom) => (
                        <Button
                          key={nom}
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => setCashReceived(String(nom))}
                        >
                          {formatRupiah(nom)}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 rounded-xl bg-blue-50/80 p-3 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-medium tabular-nums">{formatRupiah(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Diskon</span>
                    <span className="font-medium text-rose-600 tabular-nums">
                      -{formatRupiah(discountAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-blue-200/60 pt-1.5 text-slate-900">
                    <span className="font-semibold">Total Bayar</span>
                    <span className="text-base font-bold text-blue-800 tabular-nums">
                      {formatRupiah(totalAmount)}
                    </span>
                  </div>
                  {paymentMethod === "CASH" && (
                    <div className="flex justify-between text-slate-600">
                      <span>Kembalian</span>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {formatRupiah(changeAmount)}
                      </span>
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  disabled={
                    submitting ||
                    cart.length === 0 ||
                    !activeShift ||
                    (paymentMethod === "CASH" && paidNum < totalAmount)
                  }
                  onClick={handleCheckout}
                  className="h-11 w-full gap-2 bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Printer className="size-4" />
                  {submitting ? "Menyimpan Transaksi..." : "Bayar & Simpan Transaksi"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Receipt Modal after DB Save */}
      <Dialog
        open={!!completedReceipt}
        onOpenChange={(o) => !o && setCompletedReceipt(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-emerald-600" />
              Transaksi Berhasil Disimpan ({completedReceipt?.status})
            </DialogTitle>
            <DialogDescription>
              No. Invoice: <strong className="font-mono">{completedReceipt?.receiptNumber}</strong>.
              Stok dan kartu stok telah diperbarui secara atomik.
            </DialogDescription>
          </DialogHeader>

          {completedReceipt && (
            <div className="space-y-3">
              <ThermalReceiptPreview
                receiptNumber={completedReceipt.receiptNumber}
                dateTime={formatDateTimeWIB(completedReceipt.createdAt)}
                cashierName={cashierName}
                items={completedReceipt.items.map((i) => ({
                  name: i.productName,
                  qty: i.qty,
                  unit: i.unitName,
                  price: i.unitPrice,
                  subtotal: i.subtotal,
                }))}
                subtotal={completedReceipt.subtotal}
                discountAmount={completedReceipt.discountAmount}
                totalAmount={completedReceipt.totalAmount}
                paidAmount={completedReceipt.paidAmount}
                changeAmount={completedReceipt.changeAmount}
                remainingDebt={completedReceipt.remainingDebt}
                paymentMethod={completedReceipt.payments[0]?.method ?? "CASH"}
                allowPaperSwitch
              />
              <Link href={`/receipts/${completedReceipt.id}`} className="block">
                <Button variant="secondary" size="sm" className="w-full">
                  Buka Halaman Struk Khusus (58mm / 80mm & Uji ESC/POS)
                </Button>
              </Link>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
