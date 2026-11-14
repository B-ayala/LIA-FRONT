import { FiPackage } from 'react-icons/fi';
import type { Purchase } from '../../../../services/orderService';
import type { Product } from '../../../../types/product';
import FadeImage from '../../../../components/common/FadeImage/FadeImage';
import { buildCloudinaryUrl } from '../../../../utils/cloudinary';
import { parseColorOption } from '../../../../utils/constants';
import { formatDate, formatPrice } from '../../../../utils/formatters';
import { PAYMENT_METHOD_LABEL, SHIPPING_METHOD_LABEL } from '../../../../utils/labels';
import {
  getPurchaseSizesWithoutColor,
  groupPurchaseColors,
  resolvePurchaseImage,
} from '../../../../utils/purchaseColors';
import './PurchaseItemSummary.css';

const THUMB_SIZE = 72;

const thumbUrl = (url: string): string => buildCloudinaryUrl(url, { width: THUMB_SIZE * 2, quality: 'auto', format: 'auto' });

interface PurchaseItemSummaryProps {
  purchase: Purchase;
  /** Producto actual (si se pudo cargar): permite mostrar la foto del color comprado. */
  product?: Product | null;
}

const PurchaseItemSummary = ({ purchase, product }: PurchaseItemSummaryProps) => {
  const colorGroups = groupPurchaseColors(purchase.units_config);
  const sizesWithoutColor = colorGroups.length === 0 ? getPurchaseSizesWithoutColor(purchase.units_config) : [];
  const image = resolvePurchaseImage(colorGroups, product, purchase.product_image);
  const fallback = purchase.product_image ?? undefined;
  const showQuantity = colorGroups.length > 1;

  return (
    <>
      {image ? (
        <FadeImage
          src={thumbUrl(image)}
          fallbackSrc={fallback && fallback !== image ? thumbUrl(fallback) : undefined}
          alt={purchase.product_name}
          width={THUMB_SIZE}
          height={THUMB_SIZE}
          className="purchase-summary__img"
        />
      ) : (
        <div className="purchase-summary__img purchase-summary__img--empty">
          <FiPackage size={28} color="var(--primary-accent)" aria-hidden="true" />
        </div>
      )}

      <div className="purchase-summary__info">
        <p className="purchase-summary__name">{purchase.product_name}</p>
        <p className="purchase-summary__meta">
          {purchase.order_number !== null && <strong>Pedido #{purchase.order_number} · </strong>}
          {formatDate(purchase.created_at)}
        </p>

        {(colorGroups.length > 0 || sizesWithoutColor.length > 0) && (
          <ul className="purchase-summary__colors" aria-label="Variantes compradas">
            {colorGroups.map((group) => {
              const { name, hex } = parseColorOption(group.color);
              const sizes = group.sizes.map((size) => size.toUpperCase()).join(', ');
              return (
                <li key={group.color} className="purchase-summary__color">
                  <span className="purchase-summary__swatch" style={{ backgroundColor: hex }} aria-hidden="true" />
                  <span>
                    {name}
                    {showQuantity ? ` × ${group.quantity}` : ''}
                    {sizes && ` · Talle ${sizes}`}
                  </span>
                </li>
              );
            })}
            {sizesWithoutColor.length > 0 && (
              <li className="purchase-summary__color">Talle {sizesWithoutColor.map((size) => size.toUpperCase()).join(', ')}</li>
            )}
          </ul>
        )}

        <div className="purchase-summary__badges">
          <span className="purchase-summary__badge">
            {purchase.quantity} {purchase.quantity === 1 ? 'unidad' : 'unidades'}
          </span>
          {purchase.shipping_method && (
            <span className="purchase-summary__badge">
              {SHIPPING_METHOD_LABEL[purchase.shipping_method] ?? purchase.shipping_method}
            </span>
          )}
          <span className="purchase-summary__badge">
            {PAYMENT_METHOD_LABEL[purchase.payment_method] ?? purchase.payment_method}
          </span>
        </div>
      </div>

      <div className="purchase-summary__prices">
        <p className="purchase-summary__unit-price">{formatPrice(purchase.unit_price)} c/u</p>
        <p className="purchase-summary__total">{formatPrice(purchase.total_price)}</p>
      </div>
    </>
  );
};

export default PurchaseItemSummary;
