import { useRef, useState } from 'react';
import { Pagination, Box } from '@mui/material';
import { Edit, Trash2, ArrowUpDown } from 'lucide-react';
import type { AdminProduct } from '../../store/adminStore';
import type { AdminProductsSortState } from '../../hooks/useAdminProductsPage';
import type { AdminProductsSortField } from '../../../services/adminProductsPageService';
import { extractErrorMessage } from '../../../utils/errorMessage';
import { StockBadge, StatusBadge } from './ProductBadges';
import ConfirmationModal from '../../../components/common/Modal/ConfirmationModal';
import { deleteProduct as deleteProductApi } from '../../../services/productService';
import { getAuthToken } from '../../../utils/auth';
import './ProductTable.css';
import './ProductTableServer.css';
import { buildCloudinaryUrl } from '../../../utils/cloudinary';
import { formatPriceInt } from '../../../utils/formatters';

// Miniatura de listado: la imagen original pesa mucho más de lo que se ve.
const THUMB = { width: 240, crop: 'limit' } as const;

interface ProductTableProps {
    products: AdminProduct[];
    sortState: AdminProductsSortState | null;
    onSort: (field: AdminProductsSortField) => void;
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onEdit: (product: AdminProduct) => void;
    /** Se llama tras eliminar OK: el padre recarga la página actual. */
    onDeleted: () => void;
    /** Recargando una página: se atenúa la tabla sin desmontarla. */
    isRefreshing?: boolean;
}

const DELETE_ERROR_FALLBACK = 'No pudimos eliminar el producto. Reintentá.';

const ProductTableServer = ({
    products, sortState, onSort, page, totalPages, onPageChange, onEdit, onDeleted, isRefreshing = false,
}: ProductTableProps) => {
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState('');
    const deletingRef = useRef(false);

    const handleConfirmDelete = async () => {
        if (!confirmDeleteId || deletingRef.current) return;
        deletingRef.current = true;
        setDeleteError('');
        try {
            const token = await getAuthToken();
            await deleteProductApi(confirmDeleteId, token);
            onDeleted();
        } catch (err) {
            setDeleteError(extractErrorMessage(err, DELETE_ERROR_FALLBACK));
        } finally {
            deletingRef.current = false;
            setConfirmDeleteId(null);
        }
    };

    const sortIndicator = (field: AdminProductsSortField) =>
        sortState?.field === field ? (sortState.direction === 'asc' ? 'ascending' : 'descending') : 'none';

    return (
        <div className={`admin-product-table-container${isRefreshing ? ' is-refreshing' : ''}`} aria-busy={isRefreshing}>
            {deleteError && <p className="empty-message" role="alert">{deleteError}</p>}
            {/* Mobile: card layout */}
            <div className="product-card-list">
                {products.length === 0 ? (
                    <p className="empty-message">No se encontraron productos.</p>
                ) : (
                    products.map((product) => (
                        <div className="product-card" key={product.id}>
                            <div className="product-card-top">
                                {product.imageUrl ? (
                                    <img src={buildCloudinaryUrl(product.imageUrl, THUMB)} alt={product.name} className="product-card-img" loading="lazy" decoding="async" />
                                ) : (
                                    <div className="product-card-img-placeholder"></div>
                                )}
                                <div className="product-card-info">
                                    <span className="product-card-name">{product.name}</span>
                                    <span className="product-card-category">{product.category}</span>
                                </div>
                                <div className="product-card-actions">
                                    <button onClick={() => onEdit(product)} className="admin-action-btn edit" title="Editar">
                                        <Edit size={16} />
                                    </button>
                                    <button onClick={() => setConfirmDeleteId(product.id)} className="admin-action-btn delete" title="Eliminar">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                            <div className="product-card-bottom">
                                <div className="product-card-field">
                                    <span className="field-label">Precio</span>
                                    <span className="field-value">{formatPriceInt(product.price)}</span>
                                </div>
                                <div className="product-card-field">
                                    <span className="field-label">Stock</span>
                                    <StockBadge stock={product.stock} />
                                </div>
                                <div className="product-card-field">
                                    <span className="field-label">Estado</span>
                                    <StatusBadge status={product.status} />
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Tablet+: table layout */}
            <div className="admin-table-scroll">
            <table className="admin-table">
                <thead>
                    <tr>
                        <th>Imagen</th>
                        <th onClick={() => onSort('name')} className="sortable" aria-sort={sortIndicator('name')}>
                            Nombre <ArrowUpDown size={14} />
                        </th>
                        <th onClick={() => onSort('price')} className="sortable" aria-sort={sortIndicator('price')}>
                            Precio <ArrowUpDown size={14} />
                        </th>
                        <th onClick={() => onSort('stock')} className="sortable" aria-sort={sortIndicator('stock')}>
                            Stock <ArrowUpDown size={14} />
                        </th>
                        <th onClick={() => onSort('category')} className="sortable" aria-sort={sortIndicator('category')}>
                            Categoría <ArrowUpDown size={14} />
                        </th>
                        <th>Estado</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    {products.length === 0 ? (
                        <tr>
                            <td colSpan={7} className="text-center py-4 text-slate-500">No se encontraron productos.</td>
                        </tr>
                    ) : (
                        products.map((product) => (
                            <tr key={product.id}>
                                <td>
                                    {product.imageUrl ? (
                                        <img src={buildCloudinaryUrl(product.imageUrl, THUMB)} alt={product.name} className="table-img" loading="lazy" decoding="async" />
                                    ) : (
                                        <div className="table-img-placeholder"></div>
                                    )}
                                </td>
                                <td className="font-medium">{product.name}</td>
                                <td>{formatPriceInt(product.price)}</td>
                                <td>
                                    <StockBadge stock={product.stock} />
                                </td>
                                <td>{product.category}</td>
                                <td>
                                    <StatusBadge status={product.status} />
                                </td>
                                <td>
                                    <div className="table-actions">
                                        <button onClick={() => onEdit(product)} className="admin-action-btn edit" title="Editar">
                                            <Edit size={16} />
                                        </button>
                                        <button onClick={() => setConfirmDeleteId(product.id)} className="admin-action-btn delete" title="Eliminar">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
            </div>

        {totalPages > 1 && (
            <Box display="flex" justifyContent="center" alignItems="center" pt={1} pb={0.5}>
                <Pagination
                    count={totalPages}
                    page={page}
                    onChange={(_, next) => onPageChange(next)}
                    size="small"
                    siblingCount={1}
                    boundaryCount={1}
                    color="primary"
                />
            </Box>
        )}

        <ConfirmationModal
            isOpen={confirmDeleteId !== null}
            onClose={() => setConfirmDeleteId(null)}
            title="Eliminar producto"
            message="¿Estás seguro de que querés eliminar este producto? Esta acción no se puede deshacer."
            status="error"
            actionButtonText="Eliminar"
            cancelButtonText="Cancelar"
            onActionClick={handleConfirmDelete}
        />
        </div>
    );
};

export default ProductTableServer;
