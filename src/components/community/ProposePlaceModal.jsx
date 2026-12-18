import React, { useState, useEffect } from 'react';
import { placeApi } from '../../services/api';
import { useToast } from '../common/Toast';
import { AddPlaceModal } from '../../pages/user/Explore/components/AddPlaceModal';

const createDefaultPlaceForm = (initialName = '') => ({
  name: initialName || '',
  categoryName: 'Danh Lam & Thắng Cảnh',
  city: 'Đà Lạt',
  address: '',
  latitude: '',
  longitude: '',
  phoneNumber: '',
  openHours: '07:00 - 22:00',
  priceRange: 'Miễn phí tham quan',
  ticketPrice: '',
  amenities: ['Wifi miễn phí', 'Bãi đỗ xe ô tô'],
  coverImageUrl: '',
  images: [],
  description: ''
});

/**
 * Wrapper dùng chung AddPlaceModal cho luồng đóng góp địa điểm từ trang Cộng đồng.
 */
export const ProposePlaceModal = ({ isOpen, onClose, initialName = '', onPlaceCreated, currentUser }) => {
  const toast = useToast();
  const [newPlaceForm, setNewPlaceForm] = useState(() => createDefaultPlaceForm(initialName));
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNewPlaceForm(createDefaultPlaceForm(initialName));
    }
  }, [isOpen, initialName]);

  const handleGetLocationForForm = () => {
    if (!navigator.geolocation) {
      toast.showError('Trình duyệt không hỗ trợ GPS');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNewPlaceForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6)
        }));
        toast.showSuccess('Đã tự động lấy tọa độ GPS của bạn!');
      },
      (err) => {
        toast.showError('Không thể lấy tọa độ: ' + err.message);
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = newPlaceForm.name.trim();
    const trimmedAddress = newPlaceForm.address.trim();

    if (!trimmedName) {
      toast.showWarning('Vui lòng nhập tên địa điểm hoặc tên quán.');
      return;
    }
    if (!trimmedAddress) {
      toast.showWarning('Vui lòng nhập địa chỉ cụ thể (Số nhà, tên đường, phường/xã).');
      return;
    }

    setIsSubmitting(true);
    try {
      const mediaList = Array.isArray(newPlaceForm.images) ? newPlaceForm.images.filter(Boolean) : [];
      const firstImg = mediaList.find(
        (u) => !/\.(mp4|mov|webm|m4v)(\?|$)/i.test(u) && !u.includes('/video/upload/')
      );
      const cover = newPlaceForm.coverImageUrl?.trim() || firstImg || undefined;
      const images = cover && !mediaList.includes(cover) ? [cover, ...mediaList] : mediaList;
      const priceNum = newPlaceForm.ticketPrice
        ? parseFloat(String(newPlaceForm.ticketPrice).replace(/\D/g, ''))
        : null;

      const payload = {
        name: trimmedName,
        city: newPlaceForm.city?.trim() || 'Đà Lạt',
        address: trimmedAddress,
        categoryName: newPlaceForm.categoryName,
        latitude: newPlaceForm.latitude ? parseFloat(newPlaceForm.latitude) : null,
        longitude: newPlaceForm.longitude ? parseFloat(newPlaceForm.longitude) : null,
        phoneNumber: newPlaceForm.phoneNumber?.trim() || '',
        openHours: newPlaceForm.openHours?.trim() || '07:00 - 22:00',
        priceRange: newPlaceForm.priceRange || 'Miễn phí tham quan',
        ticketPrice: priceNum || 0,
        amenities: Array.isArray(newPlaceForm.amenities) ? newPlaceForm.amenities.join(', ') : '',
        coverImageUrl: cover,
        images,
        description: newPlaceForm.description?.trim() || undefined
      };

      const result = await placeApi.createPlace(payload, currentUser?.email);

      if (result?.status === 'ACTIVE') {
        toast.showSuccess(`Đã đăng địa điểm "${result.name}" thành công!`);
      } else {
        toast.showSuccess(
          'Đã gửi đề xuất. AI sẽ sơ duyệt vị trí và chống trùng lặp; quản trị viên quyết định trước khi địa điểm xuất hiện trên bản đồ.'
        );
      }

      if (onPlaceCreated) {
        onPlaceCreated(result);
      }
      onClose();
    } catch (err) {
      toast.showError('Không thể tạo địa điểm: ' + (err.message || 'Lỗi hệ thống'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AddPlaceModal
      isOpen={isOpen}
      onClose={onClose}
      newPlaceForm={newPlaceForm}
      setNewPlaceForm={setNewPlaceForm}
      onGetLocationForForm={handleGetLocationForForm}
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting}
    />
  );
};

export default ProposePlaceModal;
