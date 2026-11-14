import React, { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '../../../types/product';
import type { ProductCardOption } from '../../../types/productCardOption';
import { getProductPricing } from '../../../utils/pricing';
import { formatPrice } from '../../../utils/formatters';
import { productImageSrc } from '../../../utils/cloudinary';
import { getCardOptionIcon } from '../../../utils/cardOptionIcons';
import { resolveCardOptions } from '../../../utils/productCardOptions';
import { buildProductDetailPath } from '../../../utils/colorSelection';
import './ProductCard.css';

const HOVER_CAPABLE_QUERY = '(hover: hover)';

interface ProductCardProps {
  product: Product;
  onReadMore?: (product: Product) => void;
  cardOptions?: ProductCardOption[];
  activeColors?: readonly string[];
}

const ProductCard: React.FC<ProductCardProps> = ({ product, onReadMore, cardOptions = [], activeColors }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const detailPath = buildProductDetailPath(product, activeColors);

  // Enlaces reales (<a href>) para que funcionen clic medio, Ctrl+clic y el rastreo de buscadores.
  // Solo se intercepta cuando el contenedor (vista previa del admin) maneja la apertura él mismo.
  const handleReadMore = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onReadMore) return;
    event.preventDefault();
    onReadMore(product);
  };

  const pricing = getProductPricing(product);
  const isOutOfStock = (product.stock ?? 0) <= 0;

  const hoverImageEnabled = product.hoverImageEnabled ?? true;
  const badges = resolveCardOptions(product.cardOptions, cardOptions);
  // Sale del mismo campo que el detalle del producto, así card y detalle no se desincronizan.
  const transferPrice = product.transferPrice && product.transferPrice > 0 ? product.transferPrice : undefined;
  const rotationImages = (product.images && product.images.length > 0
    ? product.images
    : [product.image]
  ).slice(0, 2);
  const primaryImage = rotationImages[0] || product.image;
  const secondaryImage = hoverImageEnabled && rotationImages.length > 1 ? rotationImages[1] : null;

  // En touch el :hover queda "pegado" tras el tap y no se puede revertir tocando la misma card,
  // así que el volteo mobile se maneja con estado: tap alterna, tap fuera de la card revierte.
  useEffect(() => {
    if (!isFlipped) return;
    const handlePointerDownOutside = (event: PointerEvent) => {
      if (!cardRef.current?.contains(event.target as Node)) setIsFlipped(false);
    };
    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => document.removeEventListener('pointerdown', handlePointerDownOutside);
  }, [isFlipped]);

  // Desktop (con hover) abre el detalle; touch usa el tap para alternar la foto.
  const handleImageClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (globalThis.matchMedia(HOVER_CAPABLE_QUERY).matches || !secondaryImage) {
      handleReadMore(event);
      return;
    }
    event.preventDefault();
    setIsFlipped(prev => !prev);
  };

  return (
    <div
      ref={cardRef}
      className={`product-card${isOutOfStock ? ' product-card--out-of-stock' : ''}${isFlipped ? ' product-card--flipped' : ''}`}
    >
      {/* Fuera del orden de tabulación: el teclado entra por "Leer más", que lleva al mismo destino. */}
      <Link
        to={detailPath}
        className="product-card__image-container"
        onClick={handleImageClick}
        tabIndex={-1}
        aria-hidden="true"
      >
        {isOutOfStock ? (
          <div className="product-card__stock-badge">Sin stock</div>
        ) : pricing.hasPromotion && pricing.discountPercentage && (
          <div className="product-card__discount-badge">-{pricing.discountPercentage}%</div>
        )}
        <img
          src={productImageSrc(primaryImage, {
            width: 400,
            quality: 'auto',
            format: 'auto'
          })}
          srcSet={[400, 800, 1200]
            .map(w => `${productImageSrc(primaryImage, { width: w, quality: 'auto', format: 'auto' })} ${w}w`)
            .join(', ')}
          sizes="(min-width: 768px) 260px, 45vw"
          alt={product.name}
          className="product-card__image"
          loading="lazy"
          decoding="async"
          width={400}
          height={667}
        />
        {secondaryImage && (
          <img
            src={productImageSrc(secondaryImage, {
              width: 400,
              quality: 'auto',
              format: 'auto'
            })}
            srcSet={[400, 800, 1200]
              .map(w => `${productImageSrc(secondaryImage, { width: w, quality: 'auto', format: 'auto' })} ${w}w`)
              .join(', ')}
            sizes="(min-width: 768px) 260px, 45vw"
            alt={product.name}
            className="product-card__image product-card__image--secondary"
            loading="lazy"
            decoding="async"
            width={400}
            height={667}
          />
        )}
      </Link>

      <div className="product-card__content">
        <h3 className="product-card__name">{product.name}</h3>

        <div className="product-card__pricing">
          {pricing.hasPromotion && pricing.originalPrice && pricing.discountPercentage && (
            <div className="product-card__pricing-top">
              <span className="product-card__original-price">
                ${pricing.originalPrice.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="product-card__off-label">{pricing.discountPercentage}% OFF</span>
            </div>
          )}

          <p className="product-card__price">
            ${pricing.finalPrice.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        
        {(transferPrice || badges.length > 0) && (
          <ul className="product-card__badges">
            {transferPrice && (
              <li className="product-card__badge" title={`${formatPrice(transferPrice)} con transferencia`}>
                <span className="product-card__badge-label">{formatPrice(transferPrice)} con transferencia</span>
              </li>
            )}
            {badges.map((option) => {
              const Icon = getCardOptionIcon(option.icon);
              return (
                <li key={`${option.icon}-${option.label}`} className="product-card__badge" title={option.label}>
                  {Icon && <Icon size={13} className="product-card__badge-icon" aria-hidden="true" />}
                  <span className="product-card__badge-label">{option.label}</span>
                </li>
              );
            })}
          </ul>
        )}

        <div className="product-card__actions">
          <Link
            to={detailPath}
            className="product-card__button"
            onClick={handleReadMore}
            aria-label={`Leer más sobre ${product.name}`}
          >
            Leer más
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
