import { Reorder } from 'framer-motion';
import { Trash2, Copy, GripVertical, EyeOff, Eye, Pencil } from 'lucide-react';
import type { CarouselImage } from '../../store/adminStore';
import BannerCanvas from '../../../components/common/BannerCanvas/BannerCanvas';
import PendulumSlide from '../../../components/common/PendulumSlide/PendulumSlide';
import { BANNER_REFERENCE_WIDTH } from '../../../utils/carouselBanner';

export interface SlidePosition {
    slideNumber: number;
    positionInSlide: number;
    slideSize: number;
    isFirstInSlide: boolean;
}

interface CarouselListItemProps {
    image: CarouselImage;
    position: SlidePosition;
    onToggle: (image: CarouselImage) => void;
    onDelete: (image: CarouselImage) => void;
    onCopy: (url: string) => void;
    onEditBanner: (image: CarouselImage) => void;
    onEditNavbar: (image: CarouselImage) => void;
}

const CarouselListItem = ({ image, position, onToggle, onDelete, onCopy, onEditBanner, onEditNavbar }: CarouselListItemProps) => {
    const { slideNumber, positionInSlide, slideSize, isFirstInSlide } = position;
    const bannerDesign = image.kind === 'banner' ? image.design : null;
    const pendulumDesign = image.kind === 'pendulum' ? image.pendulum : null;
    const isBanner = bannerDesign !== null || pendulumDesign !== null;
    const kindLabel = pendulumDesign ? 'Slide péndulo' : 'Banner editable';

    return (
        <Reorder.Item
            value={image}
            className={`carousel-item ${isFirstInSlide ? 'slide-start' : ''}`}
        >
            {isFirstInSlide && (
                <div className="slide-indicator">Slide {slideNumber}</div>
            )}
            <div className="drag-handle">
                <GripVertical size={20} />
            </div>

            {isBanner ? (
                <button
                    type="button"
                    className={`carousel-img-preview carousel-banner-preview carousel-banner-preview--${image.deviceType}`}
                    onClick={() => onEditBanner(image)}
                    aria-label={`Editar ${kindLabel.toLowerCase()} del slide ${slideNumber}`}
                >
                    {bannerDesign && <BannerCanvas design={bannerDesign} referenceWidth={BANNER_REFERENCE_WIDTH[image.deviceType]} />}
                    {pendulumDesign && <PendulumSlide design={pendulumDesign} mode="static" />}
                </button>
            ) : (
                <div className="carousel-img-preview">
                    <img src={image.url} alt={`Slide ${slideNumber} - Img ${positionInSlide}`} />
                </div>
            )}

            <div className="carousel-item-info">
                <span className="carousel-order">
                    #{image.order} {isBanner ? `(${kindLabel})` : `(Posición ${positionInSlide}/${slideSize})`}
                </span>
                <button
                    type="button"
                    className={`status-toggle ${image.isActive ? 'active' : 'inactive'}`}
                    onClick={() => onToggle(image)}
                >
                    {image.isActive ? <><Eye size={16} /> Activa</> : <><EyeOff size={16} /> Inactiva</>}
                </button>
            </div>
            <div className="carousel-item-actions">
                {isFirstInSlide && (
                    <button
                        type="button"
                        className="carousel-nav-btn"
                        onClick={() => onEditNavbar(image)}
                        title="Color del menú sobre este slide"
                        aria-label={`Color del menú del slide ${slideNumber}${image.navbarColor ? `: ${image.navbarColor}` : ': el del sitio'}`}
                    >
                        <span
                            className={`carousel-nav-btn__dot${image.navbarColor ? '' : ' is-default'}`}
                            style={image.navbarColor ? { background: image.navbarColor } : undefined}
                        />
                        Menú
                    </button>
                )}
                {isBanner ? (
                    <button
                        type="button"
                        className="admin-action-btn edit"
                        onClick={() => onEditBanner(image)}
                        title={`Editar ${kindLabel.toLowerCase()}`}
                        aria-label={`Editar ${kindLabel.toLowerCase()}`}
                    >
                        <Pencil size={18} />
                    </button>
                ) : (
                    <button
                        type="button"
                        className="admin-action-btn copy"
                        onClick={() => onCopy(image.url)}
                        title="Copiar URL"
                        aria-label="Copiar URL"
                    >
                        <Copy size={18} />
                    </button>
                )}
                <button
                    type="button"
                    className="admin-action-btn delete"
                    onClick={() => onDelete(image)}
                    title="Eliminar"
                    aria-label="Eliminar"
                >
                    <Trash2 size={18} />
                </button>
            </div>
        </Reorder.Item>
    );
};

export default CarouselListItem;
