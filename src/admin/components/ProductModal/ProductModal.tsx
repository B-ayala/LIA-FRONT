import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import Modal from '../../../components/common/Modal/Modal';
import ConfirmationModal from '../../../components/common/Modal/ConfirmationModal';
import { ACTIVE_REQUIREMENT_MESSAGES, findMissingForActive, type ActiveRequirement } from './productActiveRequirements';
import type { AdminProduct } from '../../store/adminStore';
import type { ProductDraft } from './productDraft';
import { extractErrorMessage } from '../../../utils/errorMessage';
import type { Specification, FAQ, SizeGuide, SizeGuideType } from '../../../types/product';
import SizeGuideColumnsManager from '../SizeGuideEditor/SizeGuideColumnsManager';
import { useSizeCatalog } from '../../../hooks/useSizeCatalog';
import { DEFAULT_SIZE_COLUMNS, defaultGuideForType, isUntouchedFallbackGuide, pruneColumnSources } from '../../../utils/sizeGuideColumns';
import { cleanGuideInfo, findGuideProblem, hasGuideContent } from '../../../utils/sizeGuideInfo';
import SizeGuideInfoEditor from '../SizeGuideEditor/SizeGuideInfoEditor';
import { useSizeGuideContent } from '../../../hooks/useSizeGuideContent';
import { toTitleCase, toSentenceCase } from '../../../utils/textCase';
import { COLOR_MAP, parseColorOption } from '../../../utils/constants';
import { calculateDiscountPercentage, getProductPricing } from '../../../utils/pricing';
import { fetchCategoriesTree, createCategory, deleteCategory, type Category } from '../../../services/productService';
import { getNormalizedVariantOptions, getProductStockFromVariants, isSizeVariant, normalizeVariantOption, sanitizeProductVariants, createDefaultVariantDrafts, isPermanentVariant, withPermanentVariantDrafts } from '../../../utils/productVariants';
import { getColorOptions, remapUrl, toggleAssign } from '../../../utils/imagesByColor';
import { pruneVariantMaps } from './variantMapsPrune';
import { useRememberedImageUrls } from './useRememberedImageUrls';
import ColorImageAssignment from '../ColorImageAssignment/ColorImageAssignment';
import { useColorRemovalConfirm } from '../ColorImageAssignment/useColorRemovalConfirm';
import { Folder, FolderOpen, Dot, Plus, X, Images, CircleHelp } from 'lucide-react';
import { useVariantsTutorial } from '../VariantsTutorial/useVariantsTutorial';
import VariantsTutorialModal from '../VariantsTutorial/VariantsTutorialModal';
import CloudinaryImagePicker from '../CloudinaryImagePicker/CloudinaryImagePicker';
import ProductCardOptionsEditor, { type ProductCardOptionsEditorHandle } from '../ProductCardOptionsEditor/ProductCardOptionsEditor';
import type { ProductCardOptionsValue } from '../../../types/productCardOption';
import { useDialogA11y } from '../../../hooks/useDialogA11y';
import './ProductModal.css';
import './ProductModalStylesExtension.css';

interface ProductModalProps {
    isOpen: boolean;
    onClose: () => void;
    product: AdminProduct | null;
    /** Borrador a restaurar (al volver de la vista previa); tiene prioridad sobre `product` para llenar el formulario. */
    draft?: ProductDraft | null;
    /** El formulario no persiste: entrega el borrador para previsualizarlo y confirmarlo allá. */
    onPreview: (draft: ProductDraft) => void;
}


const tabs = ['Datos Básicos', 'Variantes', 'Promociones', 'Descripción', 'Especificaciones', 'FAQ'];
const DEFAULT_VISIBLE_VARIANT_OPTIONS = 6;
// Pestaña donde se muestra cada error de campo; lo no listado vive en Datos Básicos.
const ERROR_FIELD_TAB: Record<string, string> = {
    sizeGuide: 'Variantes',
    color: 'Variantes',
    sizes: 'Variantes',
    stock: 'Variantes',
};
// El error de un requisito de "Activo" se descarta al editar el dato que lo resuelve.
const VARIANT_REQUIREMENTS: ActiveRequirement[] = ['color', 'sizes', 'stock'];
const REQUIRED_WHEN_ACTIVE_HINT = '(obligatorio si está Activo)';
const withoutFields = (fields: string[]) => (prev: Record<string, string>) => {
    if (!fields.some(field => prev[field])) return prev;
    const next = { ...prev };
    fields.forEach(field => delete next[field]);
    return next;
};
const tabOfErrorField = (field: string) => ERROR_FIELD_TAB[field] ?? tabs[0];

const ProductModal = ({ isOpen, onClose, product, draft = null, onPreview }: ProductModalProps) => {

    const [activeTab, setActiveTab] = useState(tabs[0]);
    const tutorial = useVariantsTutorial(activeTab === 'Variantes', isOpen);
    const [dbCategories, setDbCategories] = useState<Category[]>([]);

    // Datos Básicos
    const [name, setName] = useState('');
    const [category, setCategory] = useState('');
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [newCatName, setNewCatName] = useState('');
    const [savingCategory, setSavingCategory] = useState(false);
    const [categoryError, setCategoryError] = useState('');
    const [newCatParentId, setNewCatParentId] = useState<string | null>(null);
    const [showManageCatModal, setShowManageCatModal] = useState(false);
    const [deletingCatId, setDeletingCatId] = useState<string | null>(null);
    const [manageCatError, setManageCatError] = useState('');
    const [deleteCatConfirm, setDeleteCatConfirm] = useState<{ id: string; name: string } | null>(null);
    const [catDropOpen, setCatDropOpen] = useState(false);
    const [expandedCatIds, setExpandedCatIds] = useState<Set<string>>(new Set());
    const catDropTriggerRef = useRef<HTMLButtonElement>(null);
    const [catDropPos, setCatDropPos] = useState<{ top: number; left: number; width: number; maxHeight: number; openUp: boolean } | null>(null);
    const [price, setPrice] = useState('');
    const [transferPrice, setTransferPrice] = useState('');
    const [condition, setCondition] = useState<'new' | 'used'>('new');
    const [status, setStatus] = useState<'active' | 'inactive'>('active');
    const [images, setImages] = useState<string[]>([]);
    const rememberedUrls = useRememberedImageUrls();
    const [pickerOpen, setPickerOpen] = useState(false);
    const [hoverImageEnabled, setHoverImageEnabled] = useState(true);
    const [cardOptions, setCardOptions] = useState<ProductCardOptionsValue>(null);
    const cardOptionsEditorRef = useRef<ProductCardOptionsEditorHandle>(null);

    // Promociones
    const [originalPrice, setOriginalPrice] = useState('');
    const [discount, setDiscount] = useState('');
    const [discountTouched, setDiscountTouched] = useState(false);
    const [freeShipping, setFreeShipping] = useState(false);

    // Descripción
    const [description, setDescription] = useState('');
    const [featuresText, setFeaturesText] = useState('');
    const [warranty, setWarranty] = useState('');
    const [returnPolicy, setReturnPolicy] = useState('');

    // Variantes
    const [variants, setVariants] = useState<{ name: string; optionsText: string; stockByOption?: Record<string, number>; colorsByOption?: Record<string, string[]>; imagesByOption?: Record<string, string[]> }[]>([]);
    const [sizeGuide, setSizeGuide] = useState<SizeGuide>(() => defaultGuideForType('indumentaria', []));
    const sizeCatalog = useSizeCatalog(isOpen);
    const sizeGuideContent = useSizeGuideContent(isOpen);
    const hasSavedSizeGuide = Boolean(product?.sizeGuide);
    const [expandedVariantOptions, setExpandedVariantOptions] = useState<Record<number, boolean>>({});
    const [expandedTalleCbt, setExpandedTalleCbt] = useState<string | null>(null);
    const [customColorName, setCustomColorName] = useState('');
    const [customColorHex, setCustomColorHex] = useState('#000000');
    const [customPaletteColors, setCustomPaletteColors] = useState<Record<string, string>>(() => {
        try { return JSON.parse(localStorage.getItem('db-custom-palette-colors') || '{}'); }
        catch { return {}; }
    });

    const saveCustomPaletteColor = (name: string, hex: string) => {
        const updated = { ...customPaletteColors, [name]: hex };
        setCustomPaletteColors(updated);
        localStorage.setItem('db-custom-palette-colors', JSON.stringify(updated));
    };

    const deleteCustomPaletteColor = (name: string) => {
        const updated = { ...customPaletteColors };
        delete updated[name];
        setCustomPaletteColors(updated);
        localStorage.setItem('db-custom-palette-colors', JSON.stringify(updated));
    };

    // Especificaciones
    const [specifications, setSpecifications] = useState<Specification[]>([]);

    // FAQ
    const [faqs, setFaqs] = useState<FAQ[]>([]);

    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const contentRef = useRef<HTMLDivElement>(null);
    // Se incrementa en cada validación fallida: dispara el scroll al error aunque el mensaje sea el mismo.
    const [errorRevealRequest, setErrorRevealRequest] = useState(0);

    const failValidation = (field: string, message: string) => {
        setFieldErrors({ [field]: message });
        setActiveTab(tabOfErrorField(field));
        setErrorRevealRequest(n => n + 1);
    };

    // El mensaje puede quedar fuera de vista (ej: el admin estaba abajo, en las imágenes).
    // Se desplaza solo el panel: scrollIntoView también movía el contenedor del modal y ocultaba su encabezado.
    useEffect(() => {
        const content = contentRef.current;
        if (errorRevealRequest === 0 || !content) return;
        const errorEl = content.querySelector<HTMLElement>('.form-group--error, [role="alert"]');
        if (!errorEl) return;
        const errorRect = errorEl.getBoundingClientRect();
        const contentRect = content.getBoundingClientRect();
        const centerOffset = (contentRect.height - errorRect.height) / 2;
        content.scrollTo({ top: content.scrollTop + errorRect.top - contentRect.top - centerOffset, behavior: 'smooth' });
        errorEl.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    }, [errorRevealRequest]);
    // undefined = el producto no maneja stock por talle: el formulario no gestiona su stock.
    const derivedSizeStock = useMemo(() => {
        const builtVariants = sanitizeProductVariants(
            variants.map((variant) => ({
                name: variant.name,
                options: variant.optionsText.split(','),
                stockByOption: variant.stockByOption,
            }))
        );

        return getProductStockFromVariants(builtVariants);
    }, [variants]);
    // Al editar un producto sin stock por talle se muestra (solo lectura) el stock actual.
    const unmanagedStock = product && derivedSizeStock === undefined
        ? (draft?.unmanagedStock ?? product.stock)
        : undefined;

    // Clear category error as soon as a category is selected
    React.useEffect(() => {
        if (category && fieldErrors.category) {
            setFieldErrors(prev => { const n = {...prev}; delete n.category; return n; });
        }
    }, [category]);

    const toggleCatExpand = (id: string) => {
        setExpandedCatIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    // Panel de categorías montado en un portal (document.body) para que no lo
    // recorte el overflow del modal: se posiciona con coordenadas de viewport
    // y se recalcula si el usuario hace scroll o resize con el panel abierto.
    useEffect(() => {
        if (!catDropOpen) return;

        const GAP = 4;
        const MARGIN = 12;
        const MIN_PANEL_HEIGHT = 160;

        const updatePosition = () => {
            const trigger = catDropTriggerRef.current;
            if (!trigger) return;
            const rect = trigger.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom - MARGIN;
            const spaceAbove = rect.top - MARGIN;
            const openUp = spaceBelow < MIN_PANEL_HEIGHT && spaceAbove > spaceBelow;

            setCatDropPos({
                top: openUp ? rect.top - GAP : rect.bottom + GAP,
                left: rect.left,
                width: rect.width,
                maxHeight: Math.max(120, openUp ? spaceAbove : spaceBelow),
                openUp,
            });
        };

        updatePosition();
        window.addEventListener('scroll', updatePosition, true);
        window.addEventListener('resize', updatePosition);
        return () => {
            window.removeEventListener('scroll', updatePosition, true);
            window.removeEventListener('resize', updatePosition);
        };
    }, [catDropOpen]);

    // Pre-compute tree once per dbCategories change — avoids O(n³) filters on every render
    const categoryTree = useMemo(() => (
        dbCategories
            .filter(c => c.level === 1)
            .map(cat => ({
                ...cat,
                children: dbCategories
                    .filter(c => c.parent_id === cat.id)
                    .map(sub => ({
                        ...sub,
                        children: dbCategories.filter(c => c.parent_id === sub.id),
                    })),
            }))
    ), [dbCategories]);

    // Misma función que usa la tienda pública: garantiza que la vista previa del
    // admin coincida exactamente con lo que ve el cliente (precio tachado + final).
    const pricingPreview = useMemo(() => getProductPricing({
        price: parseFloat(price) || 0,
        discount: discount ? parseFloat(discount) : undefined,
        originalPrice: originalPrice ? parseFloat(originalPrice) : undefined,
    }), [price, discount, originalPrice]);

    const formatMoney = (value: number) =>
        value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const promotionReferencePrice = useMemo(() => {
        if (product?.originalPrice && product.originalPrice > 0) return product.originalPrice;
        if (product?.price && product.price > 0) return product.price;
        return undefined;
    }, [product]);

    const syncPromotionFromPrice = (nextPriceValue: string, ignoreDiscountTouched = false) => {
        if (!product || (discountTouched && !ignoreDiscountTouched)) return;

        const nextPrice = parseFloat(nextPriceValue);
        if (!promotionReferencePrice || !Number.isFinite(nextPrice) || nextPrice <= 0) return;

        if (nextPrice < promotionReferencePrice) {
            const nextDiscount = calculateDiscountPercentage(promotionReferencePrice, nextPrice);
            setOriginalPrice(promotionReferencePrice.toString());
            setDiscount(nextDiscount ? nextDiscount.toString() : '');
            return;
        }

        if (product.originalPrice && nextPrice >= product.originalPrice) {
            setOriginalPrice('');
            setDiscount('');
            return;
        }

        setOriginalPrice(product.originalPrice?.toString() || '');
        setDiscount(product.discount?.toString() || '');
    };

    useEffect(() => {
        if (isOpen) {
            const formSource = draft ?? product;
            const savedCategory = formSource?.category || '';
            setExpandedVariantOptions({});
            fetchCategoriesTree().then(cats => {
                setDbCategories(cats);
                // Normaliza: busca la categoría de forma case-insensitive y usa el
                // nombre exacto de la DB para que coincida con el option del árbol.
                const matched = cats.find(c => c.name.toLowerCase() === savedCategory.toLowerCase());
                setCategory(matched ? matched.name : savedCategory);
            });
            setActiveTab(tabs[0]);
            if (formSource) {
                setName(formSource.name || '');
                setCategory(savedCategory);
                setPrice(formSource.price?.toString() || '');
                setTransferPrice(formSource.transferPrice?.toString() || '');
                setCondition(formSource.condition || 'new');
                setStatus(formSource.status || 'active');
                const hydratedImages = formSource.images && formSource.images.length > 0
                    ? [...formSource.images]
                    : formSource.imageUrl ? [formSource.imageUrl] : [];
                setImages(hydratedImages);
                rememberedUrls.reset();
                setOriginalPrice(formSource.originalPrice?.toString() || '');
                setDiscount(formSource.discount?.toString() || '');
                setDiscountTouched(false);
                setFreeShipping(formSource.freeShipping || false);
                setHoverImageEnabled(formSource.hoverImageEnabled ?? true);
                setCardOptions(formSource.cardOptions ?? null);
                setDescription(formSource.description || '');
                setFeaturesText((formSource.features || []).join('\n'));
                setWarranty(formSource.warranty || '');
                setReturnPolicy(formSource.returnPolicy || '');
                const dbStock = formSource.stock ?? 0;
                const savedVariants = (formSource.variants || []).map(v => ({
                    name: v.name,
                    optionsText: v.options.join(', '),
                    stockByOption: dbStock === 0 && v.stockByOption
                        ? Object.fromEntries(Object.keys(v.stockByOption).map(k => [k, 0]))
                        : v.stockByOption,
                    colorsByOption: v.colorsByOption,
                    imagesByOption: v.imagesByOption,
                }));
                const savedColorOptions = getColorOptions(formSource.variants);
                // Color y Talle son permanentes: se muestran siempre; vacías = no se usan (se descartan al guardar).
                setVariants(withPermanentVariantDrafts(pruneVariantMaps(savedVariants, savedColorOptions, hydratedImages)));
                // Una guía guardada se abre tal cual (sin precargar filas encima); sin guía, arranca con la estructura.
                setSizeGuide(formSource.sizeGuide
                    ? {
                        ...formSource.sizeGuide,
                        type: formSource.sizeGuide.type ?? 'indumentaria',
                        columns: formSource.sizeGuide.columns
                            ?? [...DEFAULT_SIZE_COLUMNS[formSource.sizeGuide.type ?? 'indumentaria']],
                    }
                    : defaultGuideForType('indumentaria', [])
                );
                setSpecifications(formSource.specifications ? [...formSource.specifications] : []);
                setFaqs(formSource.faqs ? [...formSource.faqs] : []);
            } else {
                resetForm();
            }
        }
    }, [isOpen, product, draft]);

    // El catálogo carga async: una guía nueva que el admin aún no tocó pasa a arrancar sin columnas de respaldo.
    useEffect(() => {
        if (!isOpen || hasSavedSizeGuide || sizeCatalog.status !== 'ready') return;
        setSizeGuide(prev => {
            if (!isUntouchedFallbackGuide(prev)) return prev;
            const next = defaultGuideForType(prev.type ?? 'indumentaria', sizeCatalog.sizes);
            return next.columns?.length === 0 ? next : prev;
        });
    }, [isOpen, product, draft, hasSavedSizeGuide, sizeCatalog.status, sizeCatalog.sizes]);

    const resetForm = () => {
        setName('');
        setCategory('');
        setPrice('');
        setTransferPrice('');
        setCondition('new');
        setStatus('active');
        setImages([]);
        rememberedUrls.reset();
        setOriginalPrice('');
        setDiscount('');
        setDiscountTouched(false);
        setFreeShipping(false);
        setHoverImageEnabled(true);
        setCardOptions(null);
        setDescription('');
        setFeaturesText('');
        setWarranty('');
        setReturnPolicy('');
        setVariants(createDefaultVariantDrafts());
        setExpandedVariantOptions({});
        setSizeGuide(defaultGuideForType('indumentaria', []));
        setSpecifications([]);
        setFaqs([]);
        setCustomColorName('');
        setCustomColorHex('#000000');
        setFieldErrors({});
    };

    const buildPayload = () => {
        const validImages = images.filter(url => url.trim() !== '');
        const builtVariants = sanitizeProductVariants(
            variants.map((variant) => ({
                name: toTitleCase(variant.name),
                options: variant.optionsText.split(','),
                stockByOption: variant.stockByOption,
                colorsByOption: variant.colorsByOption,
                imagesByOption: variant.imagesByOption,
            }))
        ) ?? [];
        const variantsWithPrunedMaps = pruneVariantMaps(builtVariants, getColorOptions(builtVariants), validImages);
        const sizeStock = getProductStockFromVariants(variantsWithPrunedMaps);
        // Sin talles con stock: al EDITAR no se manda `stock` (mandar 0 borraba el stock real);
        // al CREAR se manda explícito lo que indica el formulario.
        const stock = sizeStock ?? (product ? undefined : 0);

        return {
            name: toTitleCase(name.trim()),
            category: toTitleCase(category.trim()),
            price: parseFloat(price),
            originalPrice: originalPrice ? parseFloat(originalPrice) : undefined,
            transferPrice: transferPrice ? parseFloat(transferPrice) : undefined,
            stock,
            unmanagedStock: stock === undefined ? unmanagedStock : undefined,
            updatedAt: draft?.updatedAt ?? product?.updatedAt,
            imageUrl: validImages[0] || '',
            images: validImages,
            condition,
            description: toSentenceCase(description.trim()),
            discount: discount ? parseFloat(discount) : undefined,
            freeShipping,
            hoverImageEnabled,
            cardOptions,
            variants: variantsWithPrunedMaps,
            specifications: specifications.map(spec => ({ label: toTitleCase(spec.label.trim()), value: toSentenceCase(spec.value.trim()) })),
            features: toSentenceCase(featuresText).split('\n').map(f => f.trim()).filter(Boolean),
            faqs: faqs.map(faq => ({ question: toSentenceCase(faq.question.trim()), answer: toSentenceCase(faq.answer.trim()) })),
            warranty: toSentenceCase(warranty.trim()),
            returnPolicy: toSentenceCase(returnPolicy.trim()),
            sizeGuide: hasGuideContent(sizeGuide) ? cleanGuideInfo(pruneColumnSources(sizeGuide)) : undefined,
            status,
        };
    };

    const handlePreview = () => {
        // Primero, antes de que otra validación cambie de pestaña y desmonte el editor: un texto
        // escrito en "Nueva opción" sin tocar "Añadir opción" se añade (o muestra su error y frena).
        const pendingOption = cardOptionsEditorRef.current?.flushPending();
        if (pendingOption && !pendingOption.ok) return;

        // Validación de borde en el cliente (el backend revalida nombre y precio).
        if (!name.trim()) {
            failValidation('name', 'El nombre es requerido');
            return;
        }

        const priceValue = parseFloat(price);
        if (!Number.isFinite(priceValue) || priceValue <= 0) {
            failValidation('price', 'El precio es requerido y debe ser mayor a 0');
            return;
        }

        if (transferPrice.trim() !== '') {
            const transferValue = parseFloat(transferPrice);
            if (!Number.isFinite(transferValue) || transferValue <= 0) {
                failValidation('transferPrice', 'El precio con transferencia debe ser mayor a 0 (o dejalo vacío).');
                return;
            }
        }

        const sizeGuideProblem = findGuideProblem(sizeGuide);
        if (sizeGuideProblem) {
            failValidation('sizeGuide', sizeGuideProblem);
            return;
        }

        // El estado `cardOptions` recién se actualiza en el próximo render: se usa lo que devolvió el editor.
        const payload = pendingOption ? { ...buildPayload(), cardOptions: pendingOption.value } : buildPayload();
        const missing = payload.status === 'active' ? findMissingForActive(payload) : null;
        if (missing) {
            failValidation(missing, ACTIVE_REQUIREMENT_MESSAGES[missing]);
            return;
        }

        setFieldErrors({});
        onPreview(payload);
    };

    const addImage = () => setImages(prev => [...prev, '']);
    const removeImage = (i: number) => {
        rememberedUrls.reset();
        setImages(prev => prev.filter((_, j) => j !== i));
    };
    const updateImage = (i: number, value: string) => {
        // Reemplazar una foto conserva sus colores; no se poda por tecla (eso se hace al guardar).
        // Si el campo se vació y se pega otra URL, la foto de origen es la última no vacía de la fila.
        const previous = images[i];
        const origin = previous?.trim() ? previous : rememberedUrls.recall(i);
        if (previous) rememberedUrls.remember(i, previous);
        setImages(prev => {
            const updated = [...prev];
            updated[i] = value;
            return updated;
        });
        if (origin !== undefined) setVariants(prev => prev.map(variant => (
            variant.imagesByOption
                ? { ...variant, imagesByOption: remapUrl(variant.imagesByOption, origin, value) }
                : variant
        )));
    };
    const moveImageUp = (i: number) => {
        if (i === 0) return;
        rememberedUrls.reset();
        setImages(prev => {
            const updated = [...prev];
            [updated[i - 1], updated[i]] = [updated[i], updated[i - 1]];
            return updated;
        });
    };
    const moveImageDown = (i: number) => {
        rememberedUrls.reset();
        setImages(prev => {
            if (i === prev.length - 1) return prev;
            const updated = [...prev];
            [updated[i], updated[i + 1]] = [updated[i + 1], updated[i]];
            return updated;
        });
    };

    const handlePickerSelect = (selectedUrls: string[]) => {
        const newUrls = selectedUrls.filter(url => !images.includes(url));
        setImages(prev => [...prev, ...newUrls]);
    };

    const getNormalizedOptionsFromText = (variantName: string, optionsText: string) => (
        getNormalizedVariantOptions(variantName, optionsText.split(','))
    );

    const syncVariantState = (
        variantName: string,
        optionsText: string,
        stockByOption?: Record<string, number>,
        colorsByOption?: Record<string, string[]>
    ) => {
        const options = getNormalizedOptionsFromText(variantName, optionsText);
        const isSizeVariantName = isSizeVariant(variantName);

        // Solo preservamos las entradas que estaban explícitamente configuradas
        // (array no vacío). Los talles sin configurar quedan como undefined para
        // que ProductDetail los trate como "todos los colores disponibles".
        const nextColorsByOption = isSizeVariantName && colorsByOption
            ? (() => {
                const result = options.reduce<Record<string, string[]>>((acc, option) => {
                    const existing = colorsByOption[option];
                    if (existing && existing.length > 0) acc[option] = existing;
                    return acc;
                }, {});
                return Object.keys(result).length > 0 ? result : undefined;
            })()
            : undefined;

        return {
            optionsText: options.join(', '),
            stockByOption: isSizeVariantName
                ? options.reduce<Record<string, number>>((acc, option) => {
                    acc[option] = Math.max(0, stockByOption?.[option] ?? 0);
                    return acc;
                }, {})
                : undefined,
            colorsByOption: nextColorsByOption,
        };
    };

    const toggleVariantOptions = (variantIndex: number) => {
        setExpandedVariantOptions(prev => ({
            ...prev,
            [variantIndex]: !prev[variantIndex],
        }));
    };

    const updateVariantOptionStock = (variantIndex: number, option: string, rawValue: string) => {
        const nextStock = Math.max(0, Number.parseInt(rawValue.replace(/\D/g, ''), 10) || 0);

        setVariants(prev => prev.map((variant, index) => {
            if (index !== variantIndex) return variant;

            return {
                ...variant,
                stockByOption: {
                    ...(variant.stockByOption || {}),
                    [option]: nextStock,
                },
            };
        }));
    };

    const addVariantOption = (variantIndex: number, rawValue: string) => {
        let added = false;

        setVariants(prev => prev.map((variant, index) => {
            if (index !== variantIndex) return variant;

            const candidate = normalizeVariantOption(variant.name, isSizeVariant(variant.name) ? rawValue : toTitleCase(rawValue));
            if (!candidate) return variant;

            const currentOptions = getNormalizedOptionsFromText(variant.name, variant.optionsText);
            if (currentOptions.some(option => option.toLowerCase() === candidate.toLowerCase())) return variant;

            added = true;
            const syncedState = syncVariantState(
                variant.name,
                [...currentOptions, candidate].join(', '),
                variant.stockByOption,
                variant.colorsByOption
            );

            return {
                ...variant,
                ...syncedState,
            };
        }));

        return added;
    };

    const addVariant = () => setVariants(prev => [...prev, { name: '', optionsText: '' }]);
    const removeVariant = (i: number) => {
        setVariants(variants.filter((_, j) => j !== i));
        setExpandedVariantOptions(prev => {
            const next: Record<number, boolean> = {};
            Object.entries(prev).forEach(([key, value]) => {
                const numericKey = Number(key);
                if (numericKey < i) next[numericKey] = value;
                if (numericKey > i) next[numericKey - 1] = value;
            });
            return next;
        });
    };
    const applyVariantUpdate = (i: number, field: 'name' | 'optionsText', value: string) => {
        setVariants(prev => prev.map((variant, index) => {
            if (index !== i) return variant;

            const nextName = field === 'name' ? value : variant.name;
            const nextOptionsText = field === 'optionsText' ? value : variant.optionsText;
            const syncedState = syncVariantState(nextName, nextOptionsText, variant.stockByOption, variant.colorsByOption);

            return {
                ...variant,
                [field]: value,
                ...syncedState,
                name: nextName,
            };
        }));
    };

    const { guardedUpdate: updateVariant, dialogProps: colorRemovalDialog } = useColorRemovalConfirm(variants, applyVariantUpdate);

    // Una sola actualización: el color y la foto asignada entran juntos, sin estado intermedio.
    const addColorWithPhoto = (variantIndex: number, color: string, url: string) => {
        setVariants(prev => prev.map((variant, index) => {
            if (index !== variantIndex) return variant;
            const current = variant.optionsText.split(',').map(s => s.trim()).filter(Boolean);
            const optionsText = current.includes(color) ? variant.optionsText : [...current, color].join(', ');
            return {
                ...variant,
                ...syncVariantState(variant.name, optionsText, variant.stockByOption, variant.colorsByOption),
                imagesByOption: toggleAssign(variant.imagesByOption, color, url),
            };
        }));
    };

    const colorPaletteOptions = useMemo(() => [
        ...Object.keys(COLOR_MAP),
        ...Object.entries(customPaletteColors).map(([name, hex]) => `${name}|${hex}`),
    ], [customPaletteColors]);

    const updateVariantColorsByOption = (variantIndex: number, talleOption: string, selectedColors: string[]) => {
        setVariants(prev => prev.map((variant, idx) => {
            if (idx !== variantIndex) return variant;
            const next = { ...(variant.colorsByOption ?? {}), [talleOption]: selectedColors };
            // Array vacío = sin restricción: eliminar la key para que undefined quede claro
            if (selectedColors.length === 0) delete next[talleOption];
            const hasAny = Object.keys(next).length > 0;
            return {
                ...variant,
                colorsByOption: hasAny ? next : undefined,
            };
        }));
    };

    // Cada error se refiere a una versión anterior del dato: cualquier edición lo descarta.
    useEffect(() => setFieldErrors(withoutFields(['sizeGuide'])), [sizeGuide]);
    useEffect(() => setFieldErrors(withoutFields(VARIANT_REQUIREMENTS)), [variants]);
    useEffect(() => setFieldErrors(withoutFields(['images'])), [images]);

    const variantErrorOf = (variantName: string) => {
        if (variantName.trim().toLowerCase() === 'color') return fieldErrors.color;
        if (isSizeVariant(variantName)) return fieldErrors.sizes ?? fieldErrors.stock;
        return undefined;
    };

    const sizeVariantOptions = useMemo(() => {
        const talle = variants.find(variant => isSizeVariant(variant.name));
        return talle ? getNormalizedVariantOptions(talle.name, talle.optionsText.split(',')) : [];
    }, [variants]);

    const changeSizeGuideType = (type: SizeGuideType) => {
        setSizeGuide(prev => ({
            ...defaultGuideForType(type, sizeCatalog.sizes),
            unit: prev.unit,
            measurementBasis: prev.measurementBasis,
            notes: prev.notes,
            fitReferenceMode: prev.fitReferenceMode,
            fitReference: prev.fitReference,
        }));
    };

    const addSizeGuideRow = () => setSizeGuide(prev => ({
        ...prev,
        rows: [...prev.rows, { label: '', values: {} }],
    }));

    const removeSizeGuideRow = (rowIdx: number) => setSizeGuide(prev => ({
        ...prev,
        rows: prev.rows.filter((_, i) => i !== rowIdx),
    }));

    const updateSizeGuideRowLabel = (rowIdx: number, label: string) => setSizeGuide(prev => ({
        ...prev,
        rows: prev.rows.map((row, i) => i === rowIdx ? { ...row, label } : row),
    }));

    const updateSizeGuideRowValue = (rowIdx: number, size: string, value: string) => setSizeGuide(prev => ({
        ...prev,
        rows: prev.rows.map((row, i) => i === rowIdx ? { ...row, values: { ...row.values, [size]: value } } : row),
    }));

    const addSpec = () => setSpecifications([...specifications, { label: '', value: '' }]);
    const removeSpec = (i: number) => setSpecifications(specifications.filter((_, j) => j !== i));
    const updateSpec = (i: number, field: 'label' | 'value', value: string) => {
        const updated = [...specifications];
        updated[i] = { ...updated[i], [field]: value };
        setSpecifications(updated);
    };

    const handleCreateCategory = async () => {
        if (!newCatName.trim()) return;
        setSavingCategory(true);
        setCategoryError('');
        try {
            const parentCat = newCatParentId ? dbCategories.find(c => c.id === newCatParentId) : null;
            const level = parentCat ? parentCat.level + 1 : 1;
            const created = await createCategory(newCatName.trim(), newCatParentId, level);
            const updated = await fetchCategoriesTree();
            setDbCategories(updated);
            setCategory(created.name);
            setShowCategoryModal(false);
            setNewCatName('');
            setNewCatParentId(null);
        } catch (err) {
            setCategoryError(extractErrorMessage(err, 'No se pudo crear la categoría'));
        } finally {
            setSavingCategory(false);
        }
    };

    const handleDeleteCategory = async (id: string, name: string) => {
        setDeleteCatConfirm({ id, name });
    };

    const confirmDeleteCategory = async () => {
        if (!deleteCatConfirm) return;
        const { id, name } = deleteCatConfirm;
        setDeletingCatId(id);
        setManageCatError('');
        try {
            await deleteCategory(id);
            const updated = await fetchCategoriesTree();
            setDbCategories(updated);
            if (category === name) setCategory('');
        } catch (err) {
            setManageCatError(extractErrorMessage(err, 'No se pudo eliminar la categoría'));
        } finally {
            setDeletingCatId(null);
        }
    };

    const addFaq = () => setFaqs([...faqs, { question: '', answer: '' }]);
    const removeFaq = (i: number) => setFaqs(faqs.filter((_, j) => j !== i));
    const updateFaq = (i: number, field: 'question' | 'answer', value: string) => {
        const updated = [...faqs];
        updated[i] = { ...updated[i], [field]: value };
        setFaqs(updated);
    };

    const closeCreateCategory = () => { setShowCategoryModal(false); setNewCatName(''); setCategoryError(''); setNewCatParentId(null); };
    const closeManageCategories = () => { setShowManageCatModal(false); setManageCatError(''); };
    const createCategoryDialog = useDialogA11y({ open: showCategoryModal, onClose: closeCreateCategory });
    const manageCategoriesDialog = useDialogA11y({ open: showManageCatModal, onClose: closeManageCategories });

    return (
        <>
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={product ? 'Editar Producto' : 'Nuevo Producto'}
            disableEnforceFocus={pickerOpen}
        >
            <div className="product-modal-container">
                <div className="product-modal-sidebar">
                    {tabs.map(tab => {
                        const hasError = Object.keys(fieldErrors).some(field => tabOfErrorField(field) === tab);
                        return (
                            <button
                                key={tab}
                                className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
                                onClick={() => setActiveTab(tab)}
                            >
                                {tab}
                                {hasError && <span className="tab-btn__error-dot" />}
                            </button>
                        );
                    })}
                </div>

                <div className="product-modal-content" ref={contentRef}>
                    {/* ── DATOS BÁSICOS ── */}
                    {activeTab === 'Datos Básicos' && (
                        <div className="tab-pane">
                            <h3>Datos Básicos</h3>
                            <div className="admin-form-grid">
                                <div className={`form-group${fieldErrors.name ? ' form-group--error' : ''}`}>
                                    <label>Nombre del producto <small>(obligatorio)</small></label>
                                    <input
                                        type="text"
                                        placeholder="Ej: Remera Básica"
                                        value={name}
                                        onChange={e => { setName(toTitleCase(e.target.value)); if (fieldErrors.name) setFieldErrors(prev => { const n = {...prev}; delete n.name; return n; }); }}
                                    />
                                    {fieldErrors.name && <span className="field-error-msg">{fieldErrors.name}</span>}
                                </div>
                                <div className={`form-group${fieldErrors.category ? ' form-group--error' : ''}`}>
                                    <label>Categoría <small>{REQUIRED_WHEN_ACTIVE_HINT}</small></label>
                                    <div className="cat-drop-wrapper">
                                        <button
                                            type="button"
                                            ref={catDropTriggerRef}
                                            className={`cat-drop-trigger${catDropOpen ? ' cat-drop-trigger--open' : ''}`}
                                            onClick={() => setCatDropOpen(o => !o)}
                                        >
                                            <span className={category ? '' : 'cat-drop-placeholder'}>
                                                {category || '-- Seleccionar categoría --'}
                                            </span>
                                            <svg className="cat-drop-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="6 9 12 15 18 9" />
                                            </svg>
                                        </button>
                                        {catDropOpen && catDropPos && createPortal(
                                            <>
                                                <div
                                                    className="cat-drop-backdrop"
                                                    onClick={() => setCatDropOpen(false)}
                                                />
                                                <div
                                                    className="cat-drop-panel cat-drop-panel--portal"
                                                    style={{
                                                        position: 'fixed',
                                                        left: catDropPos.left,
                                                        width: catDropPos.width,
                                                        maxHeight: catDropPos.maxHeight,
                                                        ...(catDropPos.openUp
                                                            ? { bottom: window.innerHeight - catDropPos.top, top: 'auto' }
                                                            : { top: catDropPos.top, bottom: 'auto' }),
                                                    }}
                                                >
                                                <div
                                                    className="cat-drop-item"
                                                    onClick={() => { setCategory(''); setCatDropOpen(false); }}
                                                >
                                                    <span className="cat-drop-placeholder">-- Seleccionar categoría --</span>
                                                </div>
                                                {/* Fallback: categoría actual no encontrada en el árbol */}
                                                {category && !dbCategories.some(c => c.name.toLowerCase() === category.toLowerCase()) && (
                                                    <div
                                                        className="cat-drop-item cat-drop-item--active"
                                                        onClick={() => setCatDropOpen(false)}
                                                    >
                                                        {category}
                                                    </div>
                                                )}
                                                {dbCategories.filter(c => c.level === 1).map(root => {
                                                    const children = dbCategories.filter(c => c.parent_id === root.id);
                                                    const rootExpanded = expandedCatIds.has(root.id);
                                                    return (
                                                        <div key={root.id} className="cat-drop-group">
                                                            <div className="cat-drop-group-row">
                                                                <div
                                                                    className={`cat-drop-item cat-drop-item--root${category === root.name ? ' cat-drop-item--active' : ''}`}
                                                                    onClick={() => { setCategory(root.name); setCatDropOpen(false); setExpandedCatIds(new Set()); }}
                                                                >
                                                                    {root.name}
                                                                </div>
                                                                {children.length > 0 && (
                                                                    <button
                                                                        type="button"
                                                                        className="cat-drop-expand"
                                                                        onClick={() => toggleCatExpand(root.id)}
                                                                    >
                                                                        {rootExpanded ? '▲ ocultar' : 'ver más'}
                                                                    </button>
                                                                )}
                                                            </div>
                                                            {rootExpanded && children.map(child => {
                                                                const grandchildren = dbCategories.filter(c => c.parent_id === child.id);
                                                                const childExpanded = expandedCatIds.has(child.id);
                                                                return (
                                                                    <div key={child.id} className="cat-drop-subgroup">
                                                                        <div className="cat-drop-group-row">
                                                                            <div
                                                                                className={`cat-drop-item cat-drop-item--sub${category === child.name ? ' cat-drop-item--active' : ''}`}
                                                                                onClick={() => { setCategory(child.name); setCatDropOpen(false); setExpandedCatIds(new Set()); }}
                                                                            >
                                                                                {child.name}
                                                                            </div>
                                                                            {grandchildren.length > 0 && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="cat-drop-expand cat-drop-expand--sm"
                                                                                    onClick={() => toggleCatExpand(child.id)}
                                                                                >
                                                                                    {childExpanded ? '▲ ocultar' : 'ver más'}
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                        {childExpanded && grandchildren.map(gc => (
                                                                            <div
                                                                                key={gc.id}
                                                                                className={`cat-drop-item cat-drop-item--subsub${category === gc.name ? ' cat-drop-item--active' : ''}`}
                                                                                onClick={() => { setCategory(gc.name); setCatDropOpen(false); setExpandedCatIds(new Set()); }}
                                                                            >
                                                                                {gc.name}
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    );
                                                })}
                                                </div>
                                            </>,
                                            document.body
                                        )}
                                    </div>
                                    {dbCategories.length > 0 && (
                                        <button
                                            type="button"
                                            className="cat-manage-link"
                                            onClick={() => { setShowManageCatModal(true); setManageCatError(''); }}
                                        >
                                            Gestionar categorías
                                        </button>
                                    )}
                                    {fieldErrors.category && <span className="field-error-msg">{fieldErrors.category}</span>}
                                </div>
                                <div className="form-stack">
                                <div className={`form-group${fieldErrors.price ? ' form-group--error' : ''}`}>
                                    <label>Precio ($) <small>(obligatorio)</small></label>
                                    <input
                                        type="number"
                                        placeholder="0.00"
                                        value={price}
                                        onChange={e => {
                                            setPrice(e.target.value);
                                            syncPromotionFromPrice(e.target.value);
                                            if (fieldErrors.price) setFieldErrors(prev => { const n = {...prev}; delete n.price; return n; });
                                        }}
                                    />
                                    {fieldErrors.price && <span className="field-error-msg">{fieldErrors.price}</span>}
                                </div>
                                <div className={`form-group form-group--transfer${fieldErrors.transferPrice ? ' form-group--error' : ''}`}>
                                    <label htmlFor="product-transfer-price">En transferencia ($) <small>(opcional)</small></label>
                                    <input
                                        id="product-transfer-price"
                                        type="number"
                                        min="0"
                                        placeholder="Ej: 64350"
                                        value={transferPrice}
                                        onChange={e => {
                                            setTransferPrice(e.target.value);
                                            if (fieldErrors.transferPrice) setFieldErrors(prev => { const n = {...prev}; delete n.transferPrice; return n; });
                                        }}
                                    />
                                    {fieldErrors.transferPrice && <span className="field-error-msg">{fieldErrors.transferPrice}</span>}
                                </div>
                                </div>
                                <div className="form-group">
                                    <label>Stock total</label>
                                    {unmanagedStock === undefined ? (
                                        <div className="stock-derived-card">
                                            <strong>{derivedSizeStock ?? 0}</strong>
                                            <span>Se calcula automáticamente desde los talles cargados en Variantes.</span>
                                        </div>
                                    ) : (
                                        <div className="stock-derived-card">
                                            <strong>{unmanagedStock}</strong>
                                            <span>Este producto no tiene stock por talle: el stock actual se conserva al guardar. Para gestionarlo desde acá, cargá el stock de cada talle en Variantes.</span>
                                        </div>
                                    )}
                                </div>
                                <div className="form-group">
                                    <label>Condición</label>
                                    <select
                                        value={condition}
                                        onChange={e => setCondition(e.target.value as 'new' | 'used')}
                                    >
                                        <option value="new">Nuevo</option>
                                        <option value="used">Usado</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Estado</label>
                                    <select
                                        value={status}
                                        onChange={e => setStatus(e.target.value as 'active' | 'inactive')}
                                    >
                                        <option value="active">Activo</option>
                                        <option value="inactive">Inactivo</option>
                                    </select>
                                    <span className="status-hint">
                                        {status === 'active'
                                            ? 'Lo ve el cliente: pide categoría, foto, color y talle con stock.'
                                            : 'Borrador: no se muestra en la tienda. Solo pide nombre y precio.'}
                                    </span>
                                </div>
                                <div className={`form-group${fieldErrors.images ? ' form-group--error' : ''}`} style={{ gridColumn: '1 / -1' }}>
                                    <label>Imágenes del producto <small>{REQUIRED_WHEN_ACTIVE_HINT}</small></label>
                                    <p style={{ fontSize: '0.82rem', color: '#666', margin: '0 0 0.75rem' }}>
                                        La primera imagen será la principal. Podés agregar, reordenar o eliminar imágenes usando URLs.
                                    </p>
                                    <div className="img-manager">
                                        {images.length === 0 && (
                                            <p className="img-manager__empty">Sin imágenes. Agregá al menos una URL.</p>
                                        )}
                                        {images.map((url, i) => (
                                            <div key={i} className="img-manager__row">
                                                <div className="img-manager__order">
                                                    <button
                                                        type="button"
                                                        className="img-manager__move-btn"
                                                        onClick={() => moveImageUp(i)}
                                                        disabled={i === 0}
                                                        title="Subir"
                                                    >▲</button>
                                                    <span className="img-manager__idx">
                                                        {i === 0
                                                            ? <span className="img-manager__badge">Principal</span>
                                                            : i + 1
                                                        }
                                                    </span>
                                                    <button
                                                        type="button"
                                                        className="img-manager__move-btn"
                                                        onClick={() => moveImageDown(i)}
                                                        disabled={i === images.length - 1}
                                                        title="Bajar"
                                                    >▼</button>
                                                </div>
                                                <div className="img-manager__preview">
                                                    {url.trim() ? (
                                                        <img
                                                            src={url}
                                                            alt={`Imagen ${i + 1}`}
                                                            className="img-manager__thumb"
                                                            onError={e => {
                                                                (e.target as HTMLImageElement).style.opacity = '0';
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="img-manager__thumb img-manager__thumb--empty" />
                                                    )}
                                                </div>
                                                <input
                                                    type="url"
                                                    className="img-manager__input"
                                                    placeholder="https://ejemplo.com/imagen.jpg"
                                                    value={url}
                                                    onChange={e => updateImage(i, e.target.value)}
                                                />
                                                <button
                                                    type="button"
                                                    className="img-manager__delete-btn"
                                                    onClick={() => removeImage(i)}
                                                    title="Eliminar imagen"
                                                    aria-label={`Eliminar imagen ${i + 1}`}
                                                >✕</button>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="img-manager__actions">
                                        <button
                                            type="button"
                                            className="admin-btn-secondary"
                                            onClick={addImage}
                                        >
                                            + Agregar imagen
                                        </button>
                                        <button
                                            type="button"
                                            className="admin-btn-secondary"
                                            onClick={() => setPickerOpen(true)}
                                        >
                                            <Images size={14} /> Seleccionar de Cloudinary
                                        </button>
                                    </div>
                                    {fieldErrors.images && <span className="field-error-msg" role="alert">{fieldErrors.images}</span>}
                                </div>
                                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                    <label>Imagen alternativa al pasar el mouse</label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginTop: '0.5rem' }}>
                                        <input
                                            type="checkbox"
                                            checked={hoverImageEnabled}
                                            onChange={e => setHoverImageEnabled(e.target.checked)}
                                        />
                                        Mostrar la segunda imagen al pasar el mouse por la card
                                    </label>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── VARIANTES ── */}
                    {activeTab === 'Variantes' && (
                        <div className="tab-pane">
                            <div className="variants-tutorial-header">
                                <h3>Variantes</h3>
                                <button
                                    type="button"
                                    className="variants-help-btn"
                                    aria-label="Ver guía de Color y Talle"
                                    onClick={tutorial.open}
                                >
                                    <CircleHelp size={18} aria-hidden="true" /> Ver guía
                                </button>
                            </div>
                            <p style={{ color: '#666', fontSize: '0.88rem', marginBottom: '1rem' }}>
                                Ej: nombre "Color" con opciones desde la paleta — nombre "Talle" con opciones "S, M, L, XL"
                            </p>
                            <div className="variants-container">
                            {variants.map((v, i) => {
                                const isColorVariant = v.name.toLowerCase() === 'color';
                                const selectedColors = v.optionsText
                                    .split(',').map(s => s.trim()).filter(Boolean);
                                return (
                                    <div key={i} className="variant-card">
                                        <div className="admin-form-grid">
                                            <div className="form-group">
                                                <label>Nombre de variante</label>
                                                <input
                                                    type="text"
                                                    placeholder="Ej: Color"
                                                    value={v.name}
                                                    readOnly={isPermanentVariant(v.name)}
                                                    onChange={e => updateVariant(i, 'name', toTitleCase(e.target.value))}
                                                />
                                            </div>
                                            {isColorVariant ? (
                                                <div className="form-group">
                                                    <label>Colores disponibles <small>{REQUIRED_WHEN_ACTIVE_HINT}</small></label>
                                                    <div className="color-palette-picker">
                                                        {Object.entries(COLOR_MAP).map(([colorName, hex]) => {
                                                            const isSelected = selectedColors.includes(colorName);
                                                            return (
                                                                <button
                                                                    key={colorName}
                                                                    type="button"
                                                                    title={colorName}
                                                                    className={`color-palette__swatch${isSelected ? ' color-palette__swatch--selected' : ''}`}
                                                                    style={{ backgroundColor: hex }}
                                                                    onClick={() => {
                                                                        const current = new Set(selectedColors);
                                                                        if (current.has(colorName)) {
                                                                            current.delete(colorName);
                                                                        } else {
                                                                            current.add(colorName);
                                                                        }
                                                                        updateVariant(i, 'optionsText', [...current].join(', '));
                                                                    }}
                                                                />
                                                            );
                                                        })}
                                                        {Object.entries(customPaletteColors).map(([colorName, hex]) => {
                                                            const entry = `${colorName}|${hex}`;
                                                            const isSelected = selectedColors.includes(entry);
                                                            return (
                                                                <div key={colorName} className="color-palette__swatch-wrapper">
                                                                    <button
                                                                        type="button"
                                                                        title={colorName}
                                                                        className={`color-palette__swatch color-palette__swatch--saved-custom${isSelected ? ' color-palette__swatch--selected' : ''}`}
                                                                        style={{ backgroundColor: hex }}
                                                                        onClick={() => {
                                                                            const current = new Set(selectedColors);
                                                                            if (current.has(entry)) {
                                                                                current.delete(entry);
                                                                            } else {
                                                                                current.add(entry);
                                                                            }
                                                                            updateVariant(i, 'optionsText', [...current].join(', '));
                                                                        }}
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        className="color-palette__swatch-delete"
                                                                        title={`Eliminar ${colorName} de la paleta`}
                                                                        aria-label={`Eliminar ${colorName} de la paleta`}
                                                                        onClick={() => {
                                                                            deleteCustomPaletteColor(colorName);
                                                                            const newSelected = selectedColors.filter(c => c !== entry);
                                                                            if (newSelected.length !== selectedColors.length) {
                                                                                updateVariant(i, 'optionsText', newSelected.join(', '));
                                                                            }
                                                                        }}
                                                                    >✕</button>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                    {/* Colores custom ya agregados */}
                                                    {selectedColors.filter(c => c.includes('|#')).length > 0 && (
                                                        <div className="color-custom-tags">
                                                            {selectedColors.filter(c => c.includes('|#')).map(c => {
                                                                const pipeIdx = c.indexOf('|#');
                                                                const cName = c.slice(0, pipeIdx);
                                                                const cHex = c.slice(pipeIdx + 1);
                                                                return (
                                                                    <span key={c} className="color-custom-tag">
                                                                        <span className="color-custom-tag__dot" style={{ backgroundColor: cHex }} />
                                                                        {cName}
                                                                        <button
                                                                            type="button"
                                                                            className="color-custom-tag__remove"
                                                                            aria-label={`Quitar ${cName}`}
                                                                            onClick={() => {
                                                                                const current = selectedColors.filter(s => s !== c);
                                                                                updateVariant(i, 'optionsText', current.join(', '));
                                                                            }}
                                                                        >✕</button>
                                                                    </span>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                    {selectedColors.length > 0 && (
                                                        <p className="color-palette__selected-label">
                                                            Seleccionados: {selectedColors.map(c => c.includes('|#') ? c.slice(0, c.indexOf('|#')) : c).join(', ')}
                                                        </p>
                                                    )}
                                                    {/* Agregar color personalizado */}
                                                    {(() => {
                                                        const trimmed = customColorName.trim().toLowerCase();
                                                        const existingNames = selectedColors.map(c =>
                                                            c.includes('|#') ? c.slice(0, c.indexOf('|#')).toLowerCase() : c.toLowerCase()
                                                        );
                                                        const isInSelected = trimmed.length > 0 && existingNames.includes(trimmed);
                                                        const isInColorMap = trimmed.length > 0 && Object.keys(COLOR_MAP).some(k => k.toLowerCase() === trimmed);
                                                        const isInCustomPalette = trimmed.length > 0 && Object.keys(customPaletteColors).some(k => k.toLowerCase() === trimmed);
                                                        const isDuplicate = isInSelected || isInColorMap || isInCustomPalette;
                                                        const duplicateMsg = isInSelected
                                                            ? 'Ya existe ese color en la lista'
                                                            : isInColorMap
                                                            ? 'Ya existe ese color en la paleta'
                                                            : 'Ya existe ese color en los colores guardados';
                                                        return (
                                                            <>
                                                                <div className="color-custom-add">
                                                                    <span className="color-custom-add__label">Color personalizado:</span>
                                                                    <input
                                                                        type="text"
                                                                        className={`color-custom-add__name${isDuplicate ? ' color-custom-add__name--error' : ''}`}
                                                                        placeholder="Nombre (ej: Turquesa)"
                                                                        value={customColorName}
                                                                        onChange={e => setCustomColorName(toTitleCase(e.target.value))}
                                                                    />
                                                                    <input
                                                                        type="color"
                                                                        className="color-custom-add__picker"
                                                                        value={customColorHex}
                                                                        onChange={e => setCustomColorHex(e.target.value)}
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        className="color-custom-add__btn"
                                                                        disabled={!customColorName.trim() || isDuplicate}
                                                                        onClick={() => {
                                                                            const t = customColorName.trim();
                                                                            if (!t) return;
                                                                            const newEntry = `${t}|${customColorHex}`;
                                                                            const current = selectedColors.filter(Boolean);
                                                                            updateVariant(i, 'optionsText', [...current, newEntry].join(', '));
                                                                            // Guardar en paleta si no existe en COLOR_MAP ni en paleta custom
                                                                            const inMap = Object.keys(COLOR_MAP).some(k => k.toLowerCase() === t.toLowerCase());
                                                                            const inCustom = Object.keys(customPaletteColors).some(k => k.toLowerCase() === t.toLowerCase());
                                                                            if (!inMap && !inCustom) {
                                                                                saveCustomPaletteColor(t, customColorHex);
                                                                            }
                                                                            setCustomColorName('');
                                                                            setCustomColorHex('#000000');
                                                                        }}
                                                                    >
                                                                        + Agregar
                                                                    </button>
                                                                </div>
                                                                {isDuplicate && (
                                                                    <p className="color-custom-add__duplicate">
                                                                        {duplicateMsg}
                                                                    </p>
                                                                )}
                                                            </>
                                                        );
                                                    })()}
                                                    <ColorImageAssignment
                                                        images={images}
                                                        colorOptions={selectedColors}
                                                        value={v.imagesByOption}
                                                        onChange={(next) => setVariants(prev => prev.map((variant, idx) => (
                                                            idx === i ? { ...variant, imagesByOption: next } : variant
                                                        )))}
                                                        paletteOptions={colorPaletteOptions}
                                                        onAddColorWithPhoto={(color, url) => addColorWithPhoto(i, color, url)}
                                                        enabled={isOpen && activeTab === 'Variantes'}
                                                    />
                                                </div>
                                            ) : (
                                                <div className="form-group">
                                                    <label>
                                                        Opciones disponibles
                                                        {isSizeVariant(v.name) && <small> (talle y stock obligatorios si está Activo)</small>}
                                                    </label>
                                                    <div className="options-editor">
                                                        <div className="options-list">
                                                            {(() => {
                                                                const isTalleVariant = isSizeVariant(v.name);
                                                                const options = getNormalizedOptionsFromText(v.name, v.optionsText);
                                                                const shouldCollapseOptions = options.length > DEFAULT_VISIBLE_VARIANT_OPTIONS;
                                                                const isExpanded = expandedVariantOptions[i] || false;
                                                                const visibleOptions = shouldCollapseOptions && !isExpanded
                                                                    ? options.slice(0, DEFAULT_VISIBLE_VARIANT_OPTIONS)
                                                                    : options;

                                                                return visibleOptions.map((option) => {
                                                                    const normalizedOption = normalizeVariantOption(v.name, option);
                                                                    const currentStock = v.stockByOption?.[normalizedOption] ?? 0;

                                                                    return (
                                                                        <div key={normalizedOption} className={`option-tag${isTalleVariant ? ' option-tag--size' : ''}`}>
                                                                            <div className="option-tag__content">
                                                                                <span className="option-tag__label">{option}</span>
                                                                                {isTalleVariant && (
                                                                                    <label className="option-tag__stock-field">
                                                                                        <span className="option-tag__stock-label">Stock</span>
                                                                                        <input
                                                                                            type="text"
                                                                                            inputMode="numeric"
                                                                                            pattern="[0-9]*"
                                                                                            placeholder="0"
                                                                                            value={currentStock}
                                                                                            onChange={(e) => {
                                                                                                updateVariantOptionStock(i, normalizedOption, e.target.value);
                                                                                            }}
                                                                                            className="option-tag__stock-input"
                                                                                            aria-label={`Stock para talle ${option}`}
                                                                                        />
                                                                                    </label>
                                                                                )}
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                className="option-tag__remove"
                                                                                aria-label={`Eliminar opción ${option}`}
                                                                                onClick={() => {
                                                                                    const remaining = options.filter(currentOption => currentOption !== normalizedOption);
                                                                                    updateVariant(i, 'optionsText', remaining.join(', '));
                                                                                }}
                                                                            >
                                                                                <X size={14} />
                                                                            </button>
                                                                        </div>
                                                                    );
                                                                });
                                                            })()}
                                                        </div>
                                                        {(() => {
                                                            const totalOptions = getNormalizedOptionsFromText(v.name, v.optionsText).length;
                                                            if (totalOptions <= DEFAULT_VISIBLE_VARIANT_OPTIONS) return null;

                                                            const isExpanded = expandedVariantOptions[i] || false;
                                                            const hiddenCount = totalOptions - DEFAULT_VISIBLE_VARIANT_OPTIONS;

                                                            return (
                                                                <button
                                                                    type="button"
                                                                    className="options-toggle-btn"
                                                                    onClick={() => toggleVariantOptions(i)}
                                                                >
                                                                    {isExpanded ? 'Ver menos' : `Ver más (${hiddenCount})`}
                                                                </button>
                                                            );
                                                        })()}
                                                        <div className="option-input-group">
                                                            <input
                                                                type="text"
                                                                placeholder={`Ej: ${v.name === 'Talle' ? 'XL' : v.name === 'Material' ? 'Algodón' : 'Nueva opción'}`}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') {
                                                                        e.preventDefault();
                                                                        const added = addVariantOption(i, e.currentTarget.value);
                                                                        if (added) {
                                                                            e.currentTarget.value = '';
                                                                        }
                                                                    }
                                                                }}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="option-add-btn"
                                                                onClick={(e) => {
                                                                    const input = (e.currentTarget.parentElement?.querySelector('input') as HTMLInputElement);
                                                                    if (input) {
                                                                        const added = addVariantOption(i, input.value);
                                                                        if (added) {
                                                                            input.value = '';
                                                                            input.focus();
                                                                        }
                                                                    }
                                                                }}
                                                            >
                                                                <Plus size={16} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                        {/* ── Color por talle ── */}
                                        {isSizeVariant(v.name) && (() => {
                                            const colorVariant = variants.find(vv => vv.name.toLowerCase() === 'color');
                                            if (!colorVariant) return null;
                                            const allColorOptions = colorVariant.optionsText
                                                .split(',').map(s => s.trim()).filter(Boolean);
                                            if (allColorOptions.length === 0) return null;
                                            const talleOptions = getNormalizedOptionsFromText(v.name, v.optionsText);
                                            if (talleOptions.length === 0) return null;
                                            return (
                                                <div className="colors-by-talle-section">
                                                    <p className="colors-by-talle-section__title">
                                                        Colores disponibles por talle
                                                        <span className="colors-by-talle-section__optional">(opcional)</span>
                                                    </p>
                                                    <p className="colors-by-talle-section__hint">
                                                        Por defecto todos los colores están disponibles en cada talle. Tocá un talle para restringir cuáles se pueden elegir.
                                                    </p>
                                                    <div className="cbt-accordion">
                                                        {talleOptions.map(talleOpt => {
                                                            const selectedForTalle = v.colorsByOption?.[talleOpt] ?? [];
                                                            const isConfigured = selectedForTalle.length > 0;
                                                            const isExpanded = expandedTalleCbt === talleOpt;
                                                            return (
                                                                <div key={talleOpt} className={`cbt-item${isConfigured ? ' cbt-item--active' : ''}${isExpanded ? ' cbt-item--open' : ''}`}>
                                                                    {/* Cabecera: siempre visible, clickeable */}
                                                                    <button
                                                                        type="button"
                                                                        className="cbt-item__header"
                                                                        onClick={() => setExpandedTalleCbt(isExpanded ? null : talleOpt)}
                                                                    >
                                                                        <span className="cbt-item__size">{talleOpt}</span>
                                                                        <div className="cbt-item__preview">
                                                                            {isConfigured ? (
                                                                                <>
                                                                                    {selectedForTalle.slice(0, 6).map(c => {
                                                                                        const { hex } = parseColorOption(c);
                                                                                        return <span key={c} className="cbt-item__dot" style={{ background: hex }} />;
                                                                                    })}
                                                                                    {selectedForTalle.length > 6 && (
                                                                                        <span className="cbt-item__more">+{selectedForTalle.length - 6}</span>
                                                                                    )}
                                                                                </>
                                                                            ) : (
                                                                                <span className="cbt-item__free">Todos disponibles</span>
                                                                            )}
                                                                        </div>
                                                                        <span className={`cbt-item__chevron${isExpanded ? ' cbt-item__chevron--open' : ''}`}>›</span>
                                                                    </button>

                                                                    {/* Cuerpo expandido: grilla de colores con nombre */}
                                                                    {isExpanded && (
                                                                        <div className="cbt-item__body">
                                                                            <div className="cbt-color-grid">
                                                                                {allColorOptions.map(colorOpt => {
                                                                                    const { name: colorName, hex: colorHex } = parseColorOption(colorOpt);
                                                                                    const isChecked = selectedForTalle.includes(colorOpt);
                                                                                    return (
                                                                                        <button
                                                                                            key={colorOpt}
                                                                                            type="button"
                                                                                            className={`cbt-color-card${isChecked ? ' cbt-color-card--on' : ''}`}
                                                                                            onClick={() => {
                                                                                                const next = isChecked
                                                                                                    ? selectedForTalle.filter(c => c !== colorOpt)
                                                                                                    : [...selectedForTalle, colorOpt];
                                                                                                updateVariantColorsByOption(i, talleOpt, next);
                                                                                            }}
                                                                                        >
                                                                                            <span className="cbt-color-card__circle" style={{ background: colorHex }}>
                                                                                                {isChecked && <span className="cbt-color-card__check">✓</span>}
                                                                                            </span>
                                                                                            <span className="cbt-color-card__name">{colorName}</span>
                                                                                        </button>
                                                                                    );
                                                                                })}
                                                                            </div>
                                                                            {isConfigured && (
                                                                                <button
                                                                                    type="button"
                                                                                    className="cbt-reset"
                                                                                    onClick={() => updateVariantColorsByOption(i, talleOpt, [])}
                                                                                >
                                                                                    Quitar restricción
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })()}
                                        {variantErrorOf(v.name) && (
                                            <span className="field-error-msg" role="alert">{variantErrorOf(v.name)}</span>
                                        )}
                                        {!isPermanentVariant(v.name) && (
                                            <button
                                                className="admin-btn-secondary"
                                                style={{ marginTop: '0.25rem' }}
                                                onClick={() => removeVariant(i)}
                                            >
                                                Eliminar variante
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                            </div>
                            <div className="add-variant-btn-wrapper">
                                <button className="admin-btn-secondary" style={{ width: '100%' }} onClick={addVariant}>
                                    + Agregar variante
                                </button>
                            </div>

                            {/* ── Guía de talles ── */}
                            <div className="size-guide-editor">
                                <p className="size-guide-editor__title">Guía de talles</p>
                                <div className="size-guide-type-selector">
                                    <button
                                        type="button"
                                        className={`size-guide-type-btn${sizeGuide.type === 'indumentaria' ? ' size-guide-type-btn--active' : ''}`}
                                        onClick={() => changeSizeGuideType('indumentaria')}
                                    >
                                        Indumentaria
                                    </button>
                                    <button
                                        type="button"
                                        className={`size-guide-type-btn${sizeGuide.type === 'calzado' ? ' size-guide-type-btn--active' : ''}`}
                                        onClick={() => changeSizeGuideType('calzado')}
                                    >
                                        Calzado
                                    </button>
                                </div>
                                <p className="size-guide-editor__hint">
                                    {sizeGuide.type === 'calzado'
                                        ? 'Elegí los números y completá las medidas reales (ej: Largo plantilla → 35: 22.5, 36: 23). El cliente la ve en "Ver guía de talles".'
                                        : 'Elegí los talles y completá las medidas reales (ej: Busto → S: 86, M: 91). El cliente la ve en "Ver guía de talles".'}
                                </p>

                                <SizeGuideColumnsManager guide={sizeGuide} catalog={sizeCatalog} onChange={setSizeGuide} />

                                {(sizeGuide.columns ?? []).length > 0 && (
                                    <>
                                        <div className="size-guide-table-wrapper">
                                            <table className="size-guide-table">
                                                <thead>
                                                    <tr>
                                                        <th className="size-guide-table__label-col">Medida</th>
                                                        {(sizeGuide.columns ?? []).map(s => (
                                                            <th key={s} className="size-guide-table__size-col">{s}</th>
                                                        ))}
                                                        <th className="size-guide-table__del-col" />
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {sizeGuide.rows.map((row, rowIdx) => (
                                                        <tr key={rowIdx}>
                                                            <td>
                                                                <input
                                                                    type="text"
                                                                    className="size-guide-table__input"
                                                                    placeholder={sizeGuide.type === 'calzado' ? 'Ej: Largo plantilla' : 'Ej: Busto'}
                                                                    value={row.label}
                                                                    onChange={e => updateSizeGuideRowLabel(rowIdx, toSentenceCase(e.target.value))}
                                                                />
                                                            </td>
                                                            {(sizeGuide.columns ?? []).map(s => (
                                                                <td key={s}>
                                                                    <input
                                                                        type="text"
                                                                        className="size-guide-table__input size-guide-table__input--value"
                                                                        placeholder="—"
                                                                        value={row.values[s] ?? ''}
                                                                        onChange={e => updateSizeGuideRowValue(rowIdx, s, e.target.value)}
                                                                    />
                                                                </td>
                                                            ))}
                                                            <td>
                                                                <button
                                                                    type="button"
                                                                    className="size-guide-table__del-btn"
                                                                    onClick={() => removeSizeGuideRow(rowIdx)}
                                                                    title="Eliminar fila"
                                                                >
                                                                    <X size={14} />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        {sizeGuide.rows.length === 0 && (
                                            <p className="size-guide-editor__empty">Sin filas. Agregá una medida para empezar.</p>
                                        )}
                                        <button
                                            type="button"
                                            className="admin-btn-secondary"
                                            style={{ marginTop: '0.5rem' }}
                                            onClick={addSizeGuideRow}
                                        >
                                            + Agregar medida
                                        </button>
                                    </>
                                )}

                                <SizeGuideInfoEditor
                                    guide={sizeGuide}
                                    onChange={setSizeGuide}
                                    globalContent={sizeGuideContent}
                                    productImages={images.filter(url => url.trim() !== '')}
                                    variantSizes={sizeVariantOptions}
                                />
                                {fieldErrors.sizeGuide && (
                                    <p className="size-guide-columns__error" role="alert">{fieldErrors.sizeGuide}</p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── PROMOCIONES ── */}
                    {activeTab === 'Promociones' && (
                        <div className="tab-pane">
                            <h3>Promociones</h3>
                            <div className="admin-form-grid">
                                <div className="form-group">
                                    <label>Descuento (%)</label>
                                    <input
                                        type="number"
                                        placeholder="Ej: 20"
                                        value={discount}
                                        min="0"
                                        max="100"
                                        onChange={e => {
                                            setDiscountTouched(Boolean(e.target.value));
                                            setDiscount(e.target.value);
                                            // 0 es el "quitar promoción" explícito: sin esto el precio original
                                            // seguiría ganando en la tienda (tachado + % OFF).
                                            if (e.target.value !== '' && Number(e.target.value) === 0) {
                                                setOriginalPrice('');
                                            }
                                            if (!e.target.value) {
                                                setOriginalPrice('');
                                                syncPromotionFromPrice(price, true);
                                            }
                                        }}
                                    />
                                    <p style={{ fontSize: '0.8rem', color: '#666', marginTop: '0.25rem' }}>
                                        Poné 0 para quitar la promoción.
                                    </p>
                                    {price && (
                                        pricingPreview.hasPromotion ? (
                                            <p style={{ fontSize: '0.85rem', color: '#666', marginTop: '0.25rem' }}>
                                                Vista del cliente:{' '}
                                                <span style={{ textDecoration: 'line-through' }}>${formatMoney(pricingPreview.originalPrice ?? 0)}</span>
                                                {' → '}
                                                <strong>${formatMoney(pricingPreview.finalPrice)}</strong>
                                                {pricingPreview.discountPercentage ? ` (${pricingPreview.discountPercentage}% OFF)` : ''}
                                            </p>
                                        ) : (
                                            <p style={{ fontSize: '0.85rem', color: '#666', marginTop: '0.25rem' }}>
                                                Sin promoción: el cliente verá ${formatMoney(parseFloat(price) || 0)}
                                            </p>
                                        )
                                    )}
                                </div>
                                <div className="form-group">
                                    <label>Envío gratis</label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginTop: '0.5rem' }}>
                                        <input
                                            type="checkbox"
                                            checked={freeShipping}
                                            onChange={e => setFreeShipping(e.target.checked)}
                                        />
                                        Activar envío gratis
                                    </label>
                                </div>
                                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                                    <label>Opciones de la card</label>
                                    <ProductCardOptionsEditor ref={cardOptionsEditorRef} value={cardOptions} onChange={setCardOptions} />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── DESCRIPCIÓN ── */}
                    {activeTab === 'Descripción' && (
                        <div className="tab-pane">
                            <h3>Descripción</h3>
                            <div className="form-group">
                                <label>Descripción del producto</label>
                                <textarea
                                    rows={5}
                                    placeholder="Descripción detallada del producto..."
                                    value={description}
                                    onChange={e => setDescription(toSentenceCase(e.target.value))}
                                />
                            </div>
                            <div className="form-group">
                                <label>Características principales (una por línea)</label>
                                <textarea
                                    rows={4}
                                    placeholder={"Tela de algodón 100%\nLavado a mano\nDisponible en varios colores"}
                                    value={featuresText}
                                    onChange={e => setFeaturesText(toSentenceCase(e.target.value))}
                                />
                            </div>
                            <div className="admin-form-grid">
                                <div className="form-group">
                                    <label>Garantía</label>
                                    <input
                                        type="text"
                                        placeholder="Ej: 6 meses"
                                        value={warranty}
                                        onChange={e => setWarranty(toSentenceCase(e.target.value))}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Política de devolución</label>
                                    <input
                                        type="text"
                                        placeholder="Ej: 30 días para devoluciones"
                                        value={returnPolicy}
                                        onChange={e => setReturnPolicy(toSentenceCase(e.target.value))}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── ESPECIFICACIONES ── */}
                    {activeTab === 'Especificaciones' && (
                        <div className="tab-pane">
                            <h3>Especificaciones técnicas</h3>
                            <p style={{ color: '#666', fontSize: '0.88rem', marginBottom: '1rem' }}>
                                Ej: "Material" → "100% Algodón", "Talle" → "S / M / L / XL"
                            </p>
                            {specifications.map((spec, i) => (
                                <div
                                    key={i}
                                    style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}
                                >
                                    <input
                                        type="text"
                                        placeholder="Característica"
                                        value={spec.label}
                                        onChange={e => updateSpec(i, 'label', toTitleCase(e.target.value))}
                                        style={{ flex: 1 }}
                                    />
                                    <input
                                        type="text"
                                        placeholder="Valor"
                                        value={spec.value}
                                        onChange={e => updateSpec(i, 'value', toSentenceCase(e.target.value))}
                                        style={{ flex: 1 }}
                                    />
                                    <button
                                        className="admin-btn-secondary"
                                        style={{ flexShrink: 0 }}
                                        onClick={() => removeSpec(i)}
                                        aria-label={`Quitar característica ${i + 1}`}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}
                            <button className="admin-btn-secondary mt-2" onClick={addSpec}>
                                + Agregar especificación
                            </button>
                        </div>
                    )}

                    {/* ── FAQ ── */}
                    {activeTab === 'FAQ' && (
                        <div className="tab-pane">
                            <h3>Preguntas frecuentes</h3>
                            {faqs.map((faq, i) => (
                                <div
                                    key={i}
                                    style={{
                                        border: '1px solid #e0e0e0',
                                        borderRadius: '0.5rem',
                                        padding: '1rem',
                                        marginBottom: '0.75rem',
                                    }}
                                >
                                    <div className="form-group">
                                        <label>Pregunta</label>
                                        <input
                                            type="text"
                                            placeholder="¿Cuál es el tiempo de entrega?"
                                            value={faq.question}
                                            onChange={e => updateFaq(i, 'question', toSentenceCase(e.target.value))}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Respuesta</label>
                                        <textarea
                                            rows={3}
                                            placeholder="La entrega demora entre 3 y 5 días hábiles..."
                                            value={faq.answer}
                                            onChange={e => updateFaq(i, 'answer', toSentenceCase(e.target.value))}
                                        />
                                    </div>
                                    <button
                                        className="admin-btn-secondary"
                                        onClick={() => removeFaq(i)}
                                    >
                                        Eliminar pregunta
                                    </button>
                                </div>
                            ))}
                            <button className="admin-btn-secondary mt-2" onClick={addFaq}>
                                + Agregar pregunta
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {showCategoryModal && (
                <div
                    className="cat-modal-overlay"
                    onClick={closeCreateCategory}
                >
                    <div
                        ref={createCategoryDialog.dialogRef}
                        className="cat-modal cat-modal--create"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cat-modal-create-title"
                        tabIndex={-1}
                        onClick={e => e.stopPropagation()}
                        onKeyDown={createCategoryDialog.onKeyDown}
                    >
                        <h4 id="cat-modal-create-title" className="cat-modal__title">Nueva Categoría</h4>
                        <div className="form-group">
                            <label>Nombre</label>
                            <input
                                type="text"
                                placeholder="Ej: Vestidos"
                                value={newCatName}
                                onChange={e => setNewCatName(toTitleCase(e.target.value))}
                                onKeyDown={e => { if (e.key === 'Enter' && newCatName.trim()) handleCreateCategory(); }}
                                autoFocus
                            />
                        </div>
                        <div className="form-group">
                            <label>¿Dónde agregarla?</label>
                            <select
                                className="cat-parent-select"
                                value={newCatParentId ?? '__root__'}
                                onChange={e => setNewCatParentId(e.target.value === '__root__' ? null : e.target.value)}
                            >
                                <option value="__root__">— Categoría principal (nivel 1)</option>
                                {(() => {
                                    const opts: React.ReactElement[] = [];
                                    const addOpt = (cat: Category, depth: number) => {
                                        const prefix = '\u00a0\u00a0\u00a0'.repeat(depth) + (depth > 0 ? '↳ ' : '');
                                        opts.push(
                                            <option key={cat.id} value={cat.id}>
                                                {prefix}{cat.name}
                                            </option>
                                        );
                                        if (cat.level < 2) {
                                            dbCategories
                                                .filter(c => c.parent_id === cat.id)
                                                .forEach(child => addOpt(child, depth + 1));
                                        }
                                    };
                                    dbCategories.filter(c => c.level === 1).forEach(root => addOpt(root, 0));
                                    return opts;
                                })()}
                            </select>
                            <p className="cat-location-hint">
                                {newCatParentId ? (() => {
                                    const parent = dbCategories.find(c => c.id === newCatParentId);
                                    if (!parent) return null;
                                    if (parent.level === 1) {
                                        return <>Subcategoría de <strong>{parent.name}</strong></>;
                                    }
                                    const grandparent = dbCategories.find(c => c.id === parent.parent_id);
                                    return <>Subcategoría de <strong>{parent.name}</strong>{grandparent ? <> (dentro de {grandparent.name})</> : null}</>;
                                })() : 'Se creará como categoría principal'}
                            </p>
                        </div>
                        {categoryError && (
                            <p className="cat-modal__error">{categoryError}</p>
                        )}
                        <div className="cat-modal__actions">
                            <button
                                type="button"
                                className="admin-btn-secondary"
                                onClick={closeCreateCategory}
                                disabled={savingCategory}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                className="admin-btn-primary"
                                onClick={handleCreateCategory}
                                disabled={!newCatName.trim() || savingCategory}
                            >
                                {savingCategory ? 'Guardando...' : 'Crear categoría'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showManageCatModal && (
                <div
                    className="cat-modal-overlay"
                    onClick={closeManageCategories}
                >
                    <div
                        ref={manageCategoriesDialog.dialogRef}
                        className="cat-modal cat-modal--manage"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cat-modal-manage-title"
                        tabIndex={-1}
                        onClick={e => e.stopPropagation()}
                        onKeyDown={manageCategoriesDialog.onKeyDown}
                    >

                        {/* ── Header ── */}
                        <div className="cat-manage-header">
                            <div className="cat-manage-header-info">
                                <h4 id="cat-modal-manage-title" className="cat-manage-title">Gestionar Categorías</h4>
                                <p className="cat-manage-subtitle">
                                    {categoryTree.length} principal{categoryTree.length !== 1 ? 'es' : ''} · {dbCategories.length} en total
                                </p>
                            </div>
                            <button
                                type="button"
                                className="cat-manage-close-btn"
                                onClick={closeManageCategories}
                                title="Cerrar"
                                aria-label="Cerrar gestión de categorías"
                            >
                                ✕
                            </button>
                        </div>

                        {/* ── Hint ── */}
                        <div className="cat-manage-hint">
                            <p>Eliminar una categoría también elimina sus subcategorías. Pasá el cursor (o tocá) para ver las acciones.</p>
                        </div>

                        {/* ── Error ── */}
                        {manageCatError && <p className="cat-modal__error" style={{ margin: '0.6rem 1.25rem 0' }}>{manageCatError}</p>}

                        {/* ── Tree body ── */}
                        <div className="cat-manage-body">
                            {categoryTree.length === 0 ? (
                                <div className="cat-list__empty">
                                    <FolderOpen size={36} strokeWidth={1.5} className="cat-list__empty-icon" />
                                    <p>No hay categorías creadas aún.</p>
                                    <p className="cat-list__empty-sub">Usá el botón de abajo para crear la primera.</p>
                                </div>
                            ) : (
                                <div className="cat-tree">
                                    {categoryTree.map(cat => (
                                        <div key={cat.id} className="cat-tree-node">
                                            {/* Nivel 1 */}
                                            <div className="cat-tree-row cat-tree-row--1">
                                                <span className="cat-tree-icon">
                                                    <Folder size={16} strokeWidth={1.8} />
                                                </span>
                                                <span className="cat-tree-name">{cat.name}</span>
                                                {cat.children.length > 0 && (
                                                    <span className="cat-tree-badge">{cat.children.length}</span>
                                                )}
                                                <div className="cat-tree-actions">
                                                    <button
                                                        type="button"
                                                        className="cat-tree-add-btn"
                                                        title={`Agregar subcategoría en "${cat.name}"`}
                                                        onClick={() => {
                                                            setNewCatParentId(cat.id);
                                                            setShowManageCatModal(false);
                                                            setNewCatName('');
                                                            setCategoryError('');
                                                            setShowCategoryModal(true);
                                                        }}
                                                    >
                                                        <Plus size={11} strokeWidth={2.5} /> Sub
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="cat-tree-del-btn"
                                                        disabled={deletingCatId === cat.id}
                                                        onClick={() => handleDeleteCategory(cat.id, cat.name)}
                                                        title="Eliminar categoría"
                                                    >
                                                        {deletingCatId === cat.id ? '…' : <X size={13} strokeWidth={2.5} />}
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Nivel 2 */}
                                            {cat.children.length > 0 && (
                                                <div className="cat-tree-children">
                                                    {cat.children.map(sub => (
                                                        <div key={sub.id} className="cat-tree-node">
                                                            <div className="cat-tree-row cat-tree-row--2">
                                                                <span className="cat-tree-icon cat-tree-icon--sub">
                                                                    <FolderOpen size={14} strokeWidth={1.8} />
                                                                </span>
                                                                <span className="cat-tree-name cat-tree-name--sub">{sub.name}</span>
                                                                {sub.children.length > 0 && (
                                                                    <span className="cat-tree-badge">{sub.children.length}</span>
                                                                )}
                                                                <div className="cat-tree-actions">
                                                                    <button
                                                                        type="button"
                                                                        className="cat-tree-add-btn cat-tree-add-btn--sm"
                                                                        title={`Agregar subcategoría en "${sub.name}"`}
                                                                        onClick={() => {
                                                                            setNewCatParentId(sub.id);
                                                                            setShowManageCatModal(false);
                                                                            setNewCatName('');
                                                                            setCategoryError('');
                                                                            setShowCategoryModal(true);
                                                                        }}
                                                                    >
                                                                        <Plus size={10} strokeWidth={2.5} /> Sub
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="cat-tree-del-btn cat-tree-del-btn--sm"
                                                                        disabled={deletingCatId === sub.id}
                                                                        onClick={() => handleDeleteCategory(sub.id, sub.name)}
                                                                        title="Eliminar"
                                                                    >
                                                                        {deletingCatId === sub.id ? '…' : <X size={12} strokeWidth={2.5} />}
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {/* Nivel 3 */}
                                                            {sub.children.length > 0 && (
                                                                <div className="cat-tree-children cat-tree-children--deep">
                                                                    {sub.children.map(subsub => (
                                                                        <div key={subsub.id} className="cat-tree-row cat-tree-row--3">
                                                                            <span className="cat-tree-icon cat-tree-icon--subsub">
                                                                                <Dot size={16} strokeWidth={3} />
                                                                            </span>
                                                                            <span className="cat-tree-name cat-tree-name--subsub">{subsub.name}</span>
                                                                            <div className="cat-tree-actions">
                                                                                <button
                                                                                    type="button"
                                                                                    className="cat-tree-del-btn cat-tree-del-btn--sm"
                                                                                    disabled={deletingCatId === subsub.id}
                                                                                    onClick={() => handleDeleteCategory(subsub.id, subsub.name)}
                                                                                    title="Eliminar"
                                                                                >
                                                                                    {deletingCatId === subsub.id ? '…' : <X size={11} strokeWidth={2.5} />}
                                                                                </button>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* ── Footer ── */}
                        <div className="cat-manage-footer">
                            <button
                                type="button"
                                className="admin-btn-secondary"
                                onClick={() => {
                                    setShowManageCatModal(false);
                                    setManageCatError('');
                                    setNewCatParentId(null);
                                    setNewCatName('');
                                    setCategoryError('');
                                    setShowCategoryModal(true);
                                }}
                            >
                                + Nueva categoría
                            </button>
                            <button
                                type="button"
                                className="admin-btn-primary"
                                onClick={closeManageCategories}
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="product-modal-footer">
                <button className="admin-btn-secondary" onClick={onClose}>
                    Cancelar
                </button>
                <button
                    className="admin-btn-primary"
                    onClick={handlePreview}
                >
                    Ver vista previa
                </button>
            </div>

        </Modal>

        <ConfirmationModal {...colorRemovalDialog} />

        <ConfirmationModal
            isOpen={deleteCatConfirm !== null}
            onClose={() => setDeleteCatConfirm(null)}
            title={`Eliminar "${deleteCatConfirm?.name}"`}
            message="También se eliminarán sus subcategorías. Esta acción no se puede deshacer."
            status="error"
            actionButtonText="Eliminar"
            cancelButtonText="Cancelar"
            onActionClick={confirmDeleteCategory}
        />

        <VariantsTutorialModal
            isOpen={tutorial.isOpen}
            saving={tutorial.saving}
            saveError={tutorial.saveError}
            onClose={tutorial.close}
        />

        <CloudinaryImagePicker
            open={pickerOpen}
            onClose={() => setPickerOpen(false)}
            onSelect={handlePickerSelect}
        />

        </>
    );
};

export default ProductModal;
