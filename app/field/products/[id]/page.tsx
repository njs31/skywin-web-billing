import { notFound } from "next/navigation";
import { fieldProductDetail } from "@/lib/actions/field";
import { ProductDetailForm } from "./detail-form";
import { AppPriceCard } from "./app-price";
import { waitingAlertCount } from "@/lib/field-stock-alerts";

export default async function FieldProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isFinite(productId)) notFound();
  const found = await fieldProductDetail(productId);
  if (!found) notFound();
  const waiting = await waitingAlertCount(productId).catch(() => 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AppPriceCard
        productId={found.product.id}
        listed={Boolean(found.product.listed)}
        appPrice={found.product.fieldPrice != null ? Number(found.product.fieldPrice) : null}
        billingRate={Number(found.product.saleRate) || 0}
        gstRate={found.product.gstRate}
        waiting={waiting}
      />
      <ProductDetailForm
        productId={found.product.id}
        productName={found.product.name}
        sku={found.product.sku}
        mrp={found.product.mrp}
        gstRate={found.product.gstRate}
        hsnCode={found.product.hsnCode}
        stockQty={found.product.stockQty}
        placement={found.placement}
        updatedAt={found.updatedAt}
        initial={found.detail}
      />
    </div>
  );
}
