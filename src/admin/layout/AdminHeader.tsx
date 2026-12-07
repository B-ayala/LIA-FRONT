import { Menu, UserCircle } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import './AdminHeader.css';

interface AdminHeaderProps {
    toggleSidebar: () => void;
    sidebarOpen: boolean;
}

const AdminHeader = ({ toggleSidebar, sidebarOpen }: AdminHeaderProps) => {
    const currentUser = useAuthStore(state => state.currentUser);

    return (
        <header className="admin-header">
            <button
                type="button"
                className="admin-menu-toggle"
                onClick={toggleSidebar}
                aria-label={sidebarOpen ? 'Cerrar menú del panel' : 'Abrir menú del panel'}
                aria-expanded={sidebarOpen}
            >
                <Menu size={24} aria-hidden="true" />
            </button>
            <div className="admin-header-right">
                <div className="admin-user-info">
                    <UserCircle size={24} />
                    <span>{currentUser?.name ?? 'Admin'}</span>
                </div>
            </div>
        </header>
    );
};

export default AdminHeader;
