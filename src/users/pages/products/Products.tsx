import { useCallback, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import './Products.css';
import ProductGrid from '../../components/ProductGrid/ProductGrid';
import CatalogToolbar from '../../components/CatalogFilters/CatalogToolbar';
import { CatalogEmptyState, CatalogErrorState, ResultsAnnouncer } from '../../components/CatalogFilters/CatalogStates';
import SEO from '../../../components/common/SEO/SEO';
import { ALL_CATEGORIES, useCatalogProducts } from './useCatalogProducts';
import { cleanText } from '../../../utils/formatters';
import {
  EMPTY_FILTERS,
  countActiveFilters,
  describeResults,
  filtersKey,
  parseCatalogFilters,
  writeCatalogFilters,
  type FiltersUpdate,
} from '../../../utils/catalogFilters';
import { useInitialLoadTask } from '../../../components/common/InitialLoad/InitialLoadProvider';
import { useShippingInfo } from '../../../hooks/useShippingInfo';
import { useScrollIntoViewOnChange } from '../../../hooks/useScrollIntoViewOnChange';

const LOAD_ERROR_MESSAGE = 'No pudimos cargar los productos. Revisá tu conexión y reintentá.';

const Products = () => {
  const { shippingSummary } = useShippingInfo();
  const [searchParams, setSearchParams] = useSearchParams();
  const toolbarAnchorRef = useRef<HTMLDivElement>(null);

  const activeCategory = searchParams.get('category') || ALL_CATEGORIES;
  const activeSubcategory = searchParams.get('subcategory') || '';
  const activeSubSub = searchParams.get('subsubcategory') || '';
  const filterBy = cleanText(activeSubSub || activeSubcategory || activeCategory);

  // Los valores inválidos de la URL se normalizan acá; la key estabiliza la identidad
  // para que params ajenos (utm, etc.) no disparen otra consulta.
  const activeFiltersKey = filtersKey(parseCatalogFilters(searchParams));
  const filters = useMemo(() => parseCatalogFilters(new URLSearchParams(activeFiltersKey)), [activeFiltersKey]);
  const activeCount = countActiveFilters(filters);

  // Solo al cambiar orden/filtros: "Ver más" no toca la URL, así que no mueve el scroll.
  useScrollIntoViewOnChange(toolbarAnchorRef, activeFiltersKey);

  // Se parte de la URL real del navegador y no del estado de React: con dos toques seguidos
  // el segundo render puede no haber llegado y el cálculo se haría sobre filtros viejos.
  const changeFilters = useCallback((update: FiltersUpdate) => {
    const latest = new URLSearchParams(window.location.search);
    const next = typeof update === 'function' ? update(parseCatalogFilters(latest)) : update;
    setSearchParams(writeCatalogFilters(latest, next));
  }, [setSearchParams]);
  const clearFilters = () => changeFilters((current) => ({ ...EMPTY_FILTERS, sort: current.sort }));

  const { products, loading, loadingMore, hasMore, error, facets, retry, loadMore } = useCatalogProducts({
    filterBy,
    filters,
    setSearchParams,
  });
  useInitialLoadTask('route', loading);

  const breadcrumbItems = useMemo(() => {
    // Al cambiar de categoría se conserva el orden y se sueltan talle/color (dependen de la categoría).
    const goTo = (category?: string, subcategory?: string) => {
      const base = new URLSearchParams();
      if (category) base.set('category', category);
      if (subcategory) base.set('subcategory', subcategory);
      setSearchParams((prev) => writeCatalogFilters(base, { ...EMPTY_FILTERS, sort: parseCatalogFilters(prev).sort }));
    };
    const items: { label: string; onClick?: () => void }[] = [
      { label: 'Shop', onClick: () => goTo() },
    ];
    if (activeCategory && activeCategory !== 'Todos') {
      items.push({
        label: activeCategory,
        onClick: activeSubcategory ? () => goTo(activeCategory) : undefined,
      });
    }
    if (activeSubcategory) {
      items.push({
        label: activeSubcategory,
        onClick: activeSubSub ? () => goTo(activeCategory, activeSubcategory) : undefined,
      });
    }
    if (activeSubSub) {
      items.push({ label: activeSubSub });
    }
    return items;
  }, [activeCategory, activeSubcategory, activeSubSub, setSearchParams]);

  return (
    <div className="products-page">
      <SEO
        title="Catálogo de Productos"
        description={`Explorá nuestro catálogo completo de moda femenina. Ropa, accesorios y más con ${shippingSummary}.`}
        path="/products"
      />
      <div className="products-container">
        <h1 className="sr-only">Catálogo de Productos</h1>

        {/* Breadcrumb */}
        <nav className="products-breadcrumb" aria-label="breadcrumb">
          {breadcrumbItems.map((item, index) => {
            const isLast = index === breadcrumbItems.length - 1;
            return (
              <span key={index} className="products-breadcrumb__item">
                {index > 0 && (
                  <span className="products-breadcrumb__separator" aria-hidden="true">›</span>
                )}
                {item.onClick && !isLast ? (
                  <button
                    className="products-breadcrumb__link"
                    onClick={item.onClick}
                    type="button"
                  >
                    {item.label}
                  </button>
                ) : (
                  <span className={`products-breadcrumb__current${isLast && index > 0 ? ' products-breadcrumb__current--active' : ''}`}>
                    {item.label}
                  </span>
                )}
              </span>
            );
          })}
        </nav>

        <div ref={toolbarAnchorRef}>
          <CatalogToolbar
            facets={facets}
            filters={filters}
            onChange={changeFilters}
            loading={loading}
            resultCount={products.length}
            hasMore={hasMore}
          />
        </div>
        <ResultsAnnouncer message={loading || error === 'initial' ? '' : describeResults(products.length, hasMore)} />

        {error === 'initial' ? (
          <CatalogErrorState message={LOAD_ERROR_MESSAGE} onRetry={retry} />
        ) : !loading && products.length === 0 ? (
          <CatalogEmptyState filtered={activeCount > 0} onClear={clearFilters} />
        ) : (
          <>
            <ProductGrid products={products} loading={loading} skeletonCount={8} reveal activeColors={filters.colors} />
            {!loading && (hasMore || error === 'more') && (
              <div className="products-state">
                {error === 'more' && (
                  <p className="products-state__text products-state__text--enter" role="alert">{LOAD_ERROR_MESSAGE}</p>
                )}
                <button
                  type="button"
                  className="products-more-btn"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Cargando...' : error === 'more' ? 'Reintentar' : 'Ver más'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Products;
