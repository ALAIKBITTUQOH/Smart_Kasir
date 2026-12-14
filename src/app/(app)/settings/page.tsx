"use client";

import { useState } from "react";
import { Cloud, Printer, Save, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { SimulationBanner } from "@/components/shared/simulation-badge";
import { ThermalReceiptPreview } from "@/components/shared/thermal-receipt-preview";
import { SIM_STORE_INFO } from "@/lib/simulation-data";

export default function SettingsPage() {
  const [storeName, setStoreName] = useState(SIM_STORE_INFO.storeName);
  const [address, setAddress] = useState(SIM_STORE_INFO.address);
  const [phone, setPhone] = useState(SIM_STORE_INFO.phone);
  const [footer, setFooter] = useState(SIM_STORE_INFO.receiptFooter);
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">(SIM_STORE_INFO.paperWidth);
  const [printerMode, setPrinterMode] = useState(SIM_STORE_INFO.printerMode);
  const [autoPrint, setAutoPrint] = useState(SIM_STORE_INFO.autoPrint);
  const [savedNotice, setSavedNotice] = useState(false);

  function handleSavePreview(e: React.FormEvent) {
    e.preventDefault();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Toko & Printer Thermal"
        description="Konfigurasi identitas tunggal toko, format struk thermal USB/Bluetooth, serta parameter peringatan batch kedaluwarsa."
      />

      <SimulationBanner context="halaman Pengaturan" />

      <Tabs defaultValue="store" className="space-y-4">
        <TabsList className="bg-blue-50/80 p-1">
          <TabsTrigger value="store">Profil Toko & Struk</TabsTrigger>
          <TabsTrigger value="printer">Printer Thermal (ESC/POS)</TabsTrigger>
          <TabsTrigger value="infra">Hosting & Keamanan</TabsTrigger>
        </TabsList>

        <TabsContent value="store">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Store className="size-4 text-blue-600" />
                Identitas Toko Tunggal
              </CardTitle>
              <CardDescription>
                Informasi ini otomatis dicetak pada header dan footer setiap struk kasir.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleSavePreview} className="max-w-xl space-y-4">
                <div className="space-y-1.5">
                  <Label>Nama Toko</Label>
                  <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>No. Telepon / WhatsApp Toko</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Alamat Lengkap</Label>
                  <Textarea value={address} onChange={(e) => setAddress(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Catatan Footer Struk</Label>
                  <Textarea value={footer} onChange={(e) => setFooter(e.target.value)} />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <Button type="submit" className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700">
                    <Save className="size-4" />
                    Simpan Perubahan (Simulasi UI)
                  </Button>
                  {savedNotice && (
                    <span className="text-xs font-medium text-emerald-700">
                      Pratinjau konfigurasi diperbarui!
                    </span>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="printer">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Printer className="size-4 text-blue-600" />
                  Konfigurasi Printer Thermal
                </CardTitle>
                <CardDescription>
                  Mendukung WebUSB / WebSerial langsung dari Chrome/Edge (HTTPS Vercel) dan fallback browser print.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-5">
                <div className="space-y-1.5">
                  <Label>Mode Koneksi Printer</Label>
                  <Select
                    value={printerMode}
                    onValueChange={(v) => setPrinterMode((v ?? "WEBUSB") as typeof printerMode)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="WEBUSB">WebUSB Direct ESC/POS (USB Thermal)</SelectItem>
                      <SelectItem value="WEBSERIAL">WebSerial Direct (Bluetooth SPP / Serial)</SelectItem>
                      <SelectItem value="BROWSER">Browser Print Dialog Fallback (@page)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Lebar Kertas Thermal</Label>
                  <Select
                    value={paperWidth}
                    onValueChange={(v) => setPaperWidth((v ?? "58mm") as "58mm" | "80mm")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="58mm">58mm (32 karakter/baris — standar toko)</SelectItem>
                      <SelectItem value="80mm">80mm (48 karakter/baris)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Auto-Print Setelah Checkout
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Otomatis cetak struk dan buka laci kasir saat transaksi tunai selesai
                    </div>
                  </div>
                  <Switch checked={autoPrint} onCheckedChange={setAutoPrint} />
                </div>

                <Button type="button" variant="outline" className="w-full border-blue-200 text-blue-700 hover:bg-blue-50">
                  Hubungkan Perangkat WebUSB / Serial (Tersedia di Browser HTTPS)
                </Button>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-xs">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="text-base font-semibold">
                  Pratinjau Live Layout Struk ({paperWidth})
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <ThermalReceiptPreview
                  receiptNumber="INV-20261206-0001"
                  dateTime="06 Des 2026 12:10 WIB"
                  cashierName="Rani (Simulasi)"
                  items={[
                    { name: "Beras Pandan Wangi", qty: 2.5, unit: "kg", price: 16000, subtotal: 40000 },
                    { name: "Indomie Goreng", qty: 5, unit: "pcs", price: 3200, subtotal: 16000 },
                  ]}
                  totalAmount={56000}
                  paidAmount={100000}
                  changeAmount={44000}
                  paymentMethod="CASH"
                  paperWidth={paperWidth}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="infra">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Cloud className="size-4 text-blue-600" />
                Kesiapan Deployment Vercel + Supabase
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-5 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                <div>
                  <div className="font-semibold text-slate-900">Hosting Web (Vercel HTTPS)</div>
                  <div className="text-xs text-slate-500">
                    HTTPS aktif wajib agar WebUSB / WebSerial printer thermal diizinkan browser
                  </div>
                </div>
                <Badge className="bg-blue-50 text-blue-700 hover:bg-blue-50">Direncanakan</Badge>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                <div>
                  <div className="font-semibold text-slate-900">Database PostgreSQL (Supabase)</div>
                  <div className="text-xs text-slate-500">
                    Skema Prisma dengan PgBouncer pooler (`DATABASE_URL`) & migrasi langsung (`DIRECT_URL`)
                  </div>
                </div>
                <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">Skema Siap</Badge>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
