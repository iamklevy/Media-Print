"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { Ellipsis } from "lucide-react";

import { PRODUCTS } from "@/content/products";
import { btnPrimary } from "./buttons";
import { useTurnstile } from "./turnstile";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SALES_PHONE, formatPhone } from "@/lib/contact";
import { createCustomerArtworkUploadUrls, createOrderFromQuote } from "@/lib/orders/actions";
import { ArtworkInput } from "@/components/site/artwork-input";
import { putToSignedUrl } from "@/lib/storage/signed-upload";
import { MOQ_DEFAULT, isQuantityRange, quantityRangesFor } from "@/lib/orders/quantity";
import { QUOTE_HONEYPOT_FIELD } from "@/lib/orders/quote";

// one row of the packaging picker: thumbnail + name, soft berry highlight
const PRODUCT_ITEM =
  "gap-3 rounded-lg py-1.5 ps-1.5 text-[0.95rem] text-ink focus:bg-accent-soft focus:text-ink data-[state=checked]:font-semibold";

export function QuoteForm() {
  const verification = useTurnstile();
  const t = useTranslations();
  const tQty = useTranslations("quantity_ranges");
  const locale = useLocale();
  const ar = locale === "ar";
  const [sent, setSent] = useState(false);
  const [trackingUrl, setTrackingUrl] = useState<string | null>(null);
  const [error, setError] = useState<"generic" | "upload" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Blocks a second submit before React re-renders the disabled button
  // (fast double click, Enter pressed twice).
  const inFlight = useRef(false);
  const successRef = useRef<HTMLDivElement>(null);

  const searchParams = useSearchParams();
  const reorderOf = searchParams.get("reorder");
  const reorderProduct = searchParams.get("product") ?? "";
  const reorderQtyParam = searchParams.get("qty") ?? "";
  const reorderQty = isQuantityRange(reorderQtyParam) ? reorderQtyParam : "";

  // The product picks the quantity ranges on offer: each product has its own
  // minimum order (clothing packaging 300, everything else 1,000). The select
  // posts the translated product name; the slug travels alongside so the
  // server can enforce the same minimum.
  const productOther = t("f.product_other");
  // A ?product= that matches no option (e.g. an order placed in the other
  // language) starts empty rather than leaving the select out of sync.
  const knownLabel = reorderProduct === productOther || PRODUCTS.some((p) => t(`${p.key}.t`) === reorderProduct);
  const [productLabel, setProductLabel] = useState(knownLabel ? reorderProduct : "");
  const selectedProduct = PRODUCTS.find((p) => t(`${p.key}.t`) === productLabel);
  const ranges = productLabel ? quantityRangesFor(selectedProduct?.moq ?? MOQ_DEFAULT) : [];
  const [qty, setQty] = useState<string>(() => (ranges.includes(reorderQty as never) ? reorderQty : ""));
  const onProductChange = (label: string) => {
    setProductLabel(label);
    const p = PRODUCTS.find((x) => t(`${x.key}.t`) === label);
    if (!quantityRangesFor(p?.moq ?? MOQ_DEFAULT).includes(qty as never)) setQty("");
  };
  const defaultMessage = reorderOf
    ? ar
      ? `إعادة طلب — زي طلب رقم ${reorderOf} (${reorderProduct})`
      : `Reorder — same as order ${reorderOf} (${reorderProduct})`
    : "";

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (inFlight.current || sent || !verification.ready) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    const f = new FormData(e.currentTarget);

    try {
      // Attached files go straight to Storage; only their paths travel with
      // the Server Action (Vercel rejects function bodies over 4.5MB).
      const artwork = f.getAll("artwork").filter((v): v is File => v instanceof File && v.size > 0);
      f.delete("artwork");
      if (artwork.length > 0) {
        const uploadToken = await verification.challenge("artwork");
        if (uploadToken === null) return;
        const uploaded = await uploadArtwork(artwork, uploadToken);
        if (!uploaded) {
          setError("upload");
          return;
        }
        uploaded.forEach((entry) => f.append("artwork", JSON.stringify(entry)));
      }

      const token = await verification.challenge("quote");
      if (token === null) return;
      f.set("turnstile", token);
      const order = await createOrderFromQuote(f, locale);
      if (order) {
        setTrackingUrl(order.trackingUrl);
        setSent(true);
        requestAnimationFrame(() => successRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
      } else {
        setError("generic");
      }
    } catch (err) {
      console.error("createOrderFromQuote failed", err);
      setError("generic");
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  // Once sent, the filled-in form is replaced by the confirmation — leaving it
  // on screen with an active "Send" button is what led customers to submit
  // the same request again.
  if (sent) {
    return (
      <div ref={successRef} className="grid gap-2 rounded-lg bg-leaf-soft px-4 py-3 text-[0.9rem] font-semibold text-leaf">
        <p>{ar ? "تم إرسال طلب عرض السعر بنجاح!" : "Your quote request has been sent!"}</p>
        {trackingUrl && (
          <a href={trackingUrl} className="underline underline-offset-2" target="_blank" rel="noopener">
            {ar ? "تابع طلبك من هنا" : "Track your order here"}
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      {reorderOf && (
        <div className="rounded-lg bg-accent-soft px-4 py-3 text-[0.88rem] font-semibold text-accent-2">
          {ar ? `إعادة طلب رقم ${reorderOf}` : `Reordering ${reorderOf}`}
          <input type="hidden" name="source" value="reorder" />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label={t("f.name")} required>
          <Input id="name" name="name" required placeholder={t("f.name_placeholder")} />
        </Field>
        <Field id="company" label={t("f.company")}>
          <Input id="company" name="company" placeholder={t("f.company_placeholder")} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="phone" label={t("f.phone")} required>
          <Input id="phone" name="phone" type="tel" dir="ltr" required placeholder={t("f.phone_placeholder")} />
        </Field>
        <Field id="email" label={t("f.email")} required>
          <Input id="email" name="email" type="email" dir="ltr" required placeholder={t("f.email_placeholder")} />
        </Field>
      </div>

      <Field id="product" label={t("f.product")} required>
        {/* a picture per option needs a custom list; Radix still renders a hidden
            native <select name="product">, so the field posts and validates as before */}
        <Select name="product" required value={productLabel} onValueChange={onProductChange} dir={ar ? "rtl" : "ltr"}>
          <SelectTrigger
            id="product"
            className="h-11 w-full rounded-lg border-line bg-paper ps-2 data-[size=default]:h-11 text-[0.96rem] focus-visible:border-accent focus-visible:ring-accent/12 data-placeholder:text-muted"
          >
            <SelectValue placeholder={t("f.product_choose")} />
          </SelectTrigger>
          <SelectContent
            position="popper"
            sideOffset={6}
            className="max-h-[min(22rem,var(--radix-select-content-available-height))] rounded-xl bg-paper p-1"
          >
            {PRODUCTS.map((p) => (
              <SelectItem key={p.slug} value={t(`${p.key}.t`)} className={PRODUCT_ITEM}>
                <Image
                  src={p.images[0]}
                  alt=""
                  width={32}
                  height={32}
                  sizes="32px"
                  className="size-8 shrink-0 rounded-md bg-paper-2 object-cover"
                />
                {t(`${p.key}.t`)}
              </SelectItem>
            ))}
            <SelectItem value={productOther} className={PRODUCT_ITEM}>
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-paper-2 text-muted">
                <Ellipsis className="size-4" />
              </span>
              {productOther}
            </SelectItem>
          </SelectContent>
        </Select>
        <input type="hidden" name="product_slug" value={selectedProduct?.slug ?? ""} />
      </Field>

      <Field id="qty" label={t("f.qty")} required>
        <select
          id="qty"
          name="qty"
          required
          disabled={!productLabel}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          className="h-10 rounded-lg border border-line bg-paper px-3 text-[0.96rem] outline-none focus:border-accent focus:ring-3 focus:ring-accent/12 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="" disabled>
            {productLabel ? t("f.qty_choose") : t("f.qty_pick_product")}
          </option>
          {ranges.map((code) => (
            <option key={code} value={code}>
              {tQty(code)}
            </option>
          ))}
        </select>
        {productLabel && (
          <p className="text-[0.82rem] text-muted">
            {t("f.qty_min", { n: (selectedProduct?.moq ?? MOQ_DEFAULT).toLocaleString("en-US") })}
          </p>
        )}
      </Field>

      <Field id="message" label={t("f.msg")}>
        <Textarea id="message" name="message" rows={4} defaultValue={defaultMessage} placeholder={t("f.msg_placeholder")} />
      </Field>

      <ArtworkInput name="artwork" />

      {/* honeypot — off-screen and skipped by keyboard/screen readers; see QUOTE_HONEYPOT_FIELD */}
      <input
        type="text"
        name={QUOTE_HONEYPOT_FIELD}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="sr-only"
      />

      {verification.widget}
      <button type="submit" disabled={submitting || !verification.ready} className={cn(btnPrimary, "w-fit")}>
        {submitting ? (ar ? "جاري الإرسال…" : "Sending…") : t("f.submit")}
      </button>

      {error === "upload" && (
        <p className="rounded-lg bg-danger-soft px-4 py-3 text-[0.9rem] font-semibold text-danger">
          {t("f.error_upload")}
        </p>
      )}
      {error === "generic" && (
        <p className="rounded-lg bg-danger-soft px-4 py-3 text-[0.9rem] font-semibold text-danger">
          {ar ? "حصل خطأ في إرسال الطلب — من فضلك اتصل بالمبيعات مباشرة." : "Something went wrong sending your request — please call sales directly."}
        </p>
      )}

      <p className="text-[0.85rem] text-muted">{t("f.note")}</p>
      <p className="text-[0.85rem] text-muted" dir="ltr">
        {formatPhone(SALES_PHONE)}
      </p>
    </form>
  );
}

/**
 * Uploads the customer's design files directly to Storage through signed
 * URLs and returns the { path, label } entries createOrderFromQuote expects,
 * or null if any file failed to upload.
 */
async function uploadArtwork(files: File[], token: string): Promise<{ path: string; label: string }[] | null> {
  const targets = await createCustomerArtworkUploadUrls(files.map((file) => ({ name: file.name, size: file.size })), token);
  if (!targets || targets.length !== files.length) return null;

  const results = await Promise.all(
    files.map(async (file, i) => {
      const put = await putToSignedUrl(targets[i].signedUrl, file);
      return put.ok ? { path: targets[i].path, label: file.name } : null;
    })
  );
  return results.every((r) => r !== null) ? (results as { path: string; label: string }[]) : null;
}

function Field({
  id,
  label,
  required,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-[0.88rem] font-semibold">
        {label} {required && <span className="text-accent-2">*</span>}
      </Label>
      {children}
    </div>
  );
}
