import type { Product, Variant } from '../types/product';

export type SelectedVariants = Record<string, string>;

export const isSizeVariant = (variantName: string): boolean =>
  variantName.trim().toLowerCase().startsWith('talle');

const DEFAULT_VARIANT_NAMES = ['Color', 'Talle'] as const;

// Color y Talle son estándar en el catálogo: se ofrecen precargadas en el formulario.
// Si quedan sin valores, sanitizeProductVariants las descarta al guardar.
export const createDefaultVariantDrafts = (): { name: string; optionsText: string }[] =>
  DEFAULT_VARIANT_NAMES.map((name) => ({ name, optionsText: '' }));

export const isPermanentVariant = (variantName: string): boolean =>
  DEFAULT_VARIANT_NAMES.some((name) => name.toLowerCase() === variantName.trim().toLowerCase());

// Garantiza Color y Talle (en ese orden, al principio) aunque el producto guardado no los traiga.
export const withPermanentVariantDrafts = <T extends { name: string; optionsText: string }>(
  drafts: T[],
): (T | { name: string; optionsText: string })[] => {
  const permanent = DEFAULT_VARIANT_NAMES.map(
    (name) =>
      drafts.find((draft) => draft.name.trim().toLowerCase() === name.toLowerCase()) ?? { name, optionsText: '' },
  );
  return [...permanent, ...drafts.filter((draft) => !isPermanentVariant(draft.name))];
};

export const normalizeVariantOption = (variantName: string, option: string): string => {
  const trimmed = option.trim();

  if (!trimmed) {
    return '';
  }

  return isSizeVariant(variantName) ? trimmed.toUpperCase() : trimmed;
};

export const getNormalizedVariantOptions = (variantName: string, options: string[]): string[] =>
  options
    .map((option) => normalizeVariantOption(variantName, option))
    .filter(Boolean)
    .filter((option, index, list) => list.indexOf(option) === index);

export const sanitizeVariant = (variant: Variant): Variant => {
  const name = variant.name.trim();
  const options = getNormalizedVariantOptions(name, variant.options ?? []);

  if (!isSizeVariant(name)) {
    return {
      ...variant,
      name,
      options,
      stockByOption: undefined,
    };
  }

  // Una variante de talle sin stock por opción (ningún valor numérico) significa
  // que el stock se controla a nivel producto (columna `stock`), no por talle.
  // Fabricar ceros acá lo trataría como "agotado en todos los talles", lo que
  // ocultaba el producto del home/catálogo y bloqueaba su compra.
  const tracksStockByOption = !!variant.stockByOption
    && options.some((option) => Number.isFinite(variant.stockByOption?.[option]));

  if (!tracksStockByOption) {
    return {
      ...variant,
      name,
      options,
      stockByOption: undefined,
    };
  }

  const stockByOption = options.reduce<Record<string, number>>((acc, option) => {
    const rawStock = variant.stockByOption?.[option];
    acc[option] = Number.isFinite(rawStock) ? Math.max(0, rawStock ?? 0) : 0;
    return acc;
  }, {});

  return {
    ...variant,
    name,
    options,
    stockByOption,
  };
};

export const sanitizeProductVariants = (variants?: Variant[] | null): Variant[] | undefined => {
  if (!variants || variants.length === 0) {
    return undefined;
  }

  const sanitized = variants
    .map(sanitizeVariant)
    .filter((variant) => variant.name && variant.options.length > 0);

  return sanitized.length > 0 ? sanitized : undefined;
};

export const getVariantOptionStock = (variant: Variant, option: string): number | undefined => {
  if (!isSizeVariant(variant.name)) {
    return undefined;
  }

  const normalizedOption = normalizeVariantOption(variant.name, option);
  const rawStock = variant.stockByOption?.[normalizedOption];

  if (!Number.isFinite(rawStock)) {
    return undefined;
  }

  return Math.max(0, rawStock ?? 0);
};

export const isVariantOptionAvailable = (variant: Variant, option: string): boolean => {
  const optionStock = getVariantOptionStock(variant, option);
  return optionStock === undefined || optionStock > 0;
};

/**
 * Tope de unidades de un mismo producto por compra: mismo valor que `MAX_QUANTITY_PER_LINE`
 * del backend (utils/checkoutRules.js). Si se cambia allá, cambiarlo acá.
 */
export const MAX_QUANTITY_PER_LINE = 20;

/**
 * Unidades de un producto que entran en una línea del carrito: el stock, con el tope por compra.
 * Un stock ausente (NULL en la base) es "sin stock", igual que en el checkout del backend:
 * antes se trataba como infinito y la compra fallaba recién al confirmar.
 */
export const getProductStockLimit = (product: Product): number => {
  if (typeof product.stock !== 'number' || !Number.isFinite(product.stock)) return 0;
  return Math.min(Math.max(0, product.stock), MAX_QUANTITY_PER_LINE);
};

/** true si lo que frena agregar más unidades es el tope por compra y no el stock. */
export const isLineCapReached = (product: Product, quantityInCart: number): boolean =>
  typeof product.stock === 'number' && product.stock > MAX_QUANTITY_PER_LINE && quantityInCart >= MAX_QUANTITY_PER_LINE;

export const getSizeVariant = (product: Product): Variant | undefined =>
  sanitizeProductVariants(product.variants)?.find((variant) => isSizeVariant(variant.name));

export const getSelectedSizeOption = (product: Product, selectedVariants: SelectedVariants): string | undefined => {
  const sizeVariant = getSizeVariant(product);

  if (!sizeVariant) {
    return undefined;
  }

  const selected = selectedVariants[sizeVariant.name];
  const normalizedSelection = normalizeVariantOption(sizeVariant.name, selected ?? '');

  if (!normalizedSelection || !sizeVariant.options.includes(normalizedSelection)) {
    return undefined;
  }

  return normalizedSelection;
};

export const countReservedQuantityForSelection = (
  product: Product,
  unitVariants: SelectedVariants[],
  selectedVariants: SelectedVariants
): number => {
  const sizeVariant = getSizeVariant(product);
  const selectedSize = getSelectedSizeOption(product, selectedVariants);

  if (!sizeVariant || !selectedSize) {
    return unitVariants.length;
  }

  return unitVariants.reduce((total, unitSelection) => {
    const unitSize = normalizeVariantOption(sizeVariant.name, unitSelection[sizeVariant.name] ?? '');
    return total + (unitSize === selectedSize ? 1 : 0);
  }, 0);
};

export const getSelectionStockLimit = (product: Product, selectedVariants: SelectedVariants): number => {
  const sizeVariant = getSizeVariant(product);
  const selectedSize = getSelectedSizeOption(product, selectedVariants);

  if (!sizeVariant || !selectedSize || !sizeVariant.stockByOption) {
    return getProductStockLimit(product);
  }

  return Math.min(Math.max(0, sizeVariant.stockByOption?.[selectedSize] ?? 0), MAX_QUANTITY_PER_LINE);
};

export const getAvailableQuantityForSelection = (
  product: Product,
  selectedVariants: SelectedVariants,
  reservedUnitVariants: SelectedVariants[] = []
): number => {
  const selectionStockLimit = getSelectionStockLimit(product, selectedVariants);
  const reservedQuantity = countReservedQuantityForSelection(product, reservedUnitVariants, selectedVariants);

  if (!Number.isFinite(selectionStockLimit)) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.max(0, selectionStockLimit - reservedQuantity);
};

export const canAddAnotherUnitWithSelection = (product: Product, unitVariants: SelectedVariants[]): boolean => {
  if (unitVariants.length === 0) {
    return getProductStockLimit(product) > 0;
  }

  if (unitVariants.length >= getProductStockLimit(product)) {
    return false;
  }

  const fallbackVariants = unitVariants[unitVariants.length - 1] ?? {};
  return areUnitVariantSelectionsValid(product, [...unitVariants, { ...fallbackVariants }]);
};

export const getProductStockFromVariants = (variants?: Variant[] | null): number | undefined => {
  const sizeVariant = sanitizeProductVariants(variants)?.find((variant) => isSizeVariant(variant.name));

  if (!sizeVariant?.stockByOption) {
    return undefined;
  }

  return Object.values(sizeVariant.stockByOption).reduce((total, optionStock) => total + optionStock, 0);
};

export const sanitizeSelectedVariants = (product: Product, selectedVariants: SelectedVariants): SelectedVariants => {
  const variants = sanitizeProductVariants(product.variants) ?? [];

  return variants.reduce<SelectedVariants>((acc, variant) => {
    const selected = selectedVariants[variant.name];
    const normalizedSelection = normalizeVariantOption(variant.name, selected ?? '');

    if (!normalizedSelection) {
      return acc;
    }

    if (!variant.options.includes(normalizedSelection)) {
      return acc;
    }

    if (!isVariantOptionAvailable(variant, normalizedSelection)) {
      return acc;
    }

    acc[variant.name] = normalizedSelection;
    return acc;
  }, {});
};

export const getMissingVariantSelections = (product: Product, selectedVariants: SelectedVariants): string[] => {
  const variants = sanitizeProductVariants(product.variants) ?? [];
  const sanitizedSelections = sanitizeSelectedVariants(product, selectedVariants);

  return variants
    .filter((variant) => !sanitizedSelections[variant.name])
    .map((variant) => variant.name);
};

export const getInvalidVariantSelections = (product: Product, selectedVariants: SelectedVariants): string[] => {
  const variants = sanitizeProductVariants(product.variants) ?? [];

  return variants
    .filter((variant) => {
      const selected = selectedVariants[variant.name];

      if (!selected) {
        return false;
      }

      const normalizedSelection = normalizeVariantOption(variant.name, selected);
      return !normalizedSelection || !variant.options.includes(normalizedSelection) || !isVariantOptionAvailable(variant, normalizedSelection);
    })
    .map((variant) => variant.name);
};

export const areUnitVariantSelectionsValid = (product: Product, unitVariants: SelectedVariants[]): boolean => {
  const variants = sanitizeProductVariants(product.variants) ?? [];

  if (variants.length === 0) {
    return true;
  }

  if (unitVariants.length === 0) {
    return false;
  }

  const everyUnitIsValid = unitVariants.every((selection) => {
    const sanitized = sanitizeSelectedVariants(product, selection);
    return variants.every((variant) => Boolean(sanitized[variant.name]));
  });

  if (!everyUnitIsValid) {
    return false;
  }

  const sizeVariant = getSizeVariant(product);

  if (!sizeVariant?.stockByOption) {
    return unitVariants.length <= getProductStockLimit(product);
  }

  const sizeCounts = unitVariants.reduce<Record<string, number>>((acc, selection) => {
    const selectedSize = normalizeVariantOption(sizeVariant.name, selection[sizeVariant.name] ?? '');

    if (!selectedSize) {
      return acc;
    }

    acc[selectedSize] = (acc[selectedSize] ?? 0) + 1;
    return acc;
  }, {});

  if (Object.entries(sizeCounts).some(([option, count]) => count > Math.max(0, sizeVariant.stockByOption?.[option] ?? 0))) {
    return false;
  }

  return unitVariants.length <= getProductStockLimit(product);
};