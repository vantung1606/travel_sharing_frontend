import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useToast } from '../common/Toast';
import { useApp } from '../../context/AppContext';
import { X, Calendar, MapPin, Clock, Car, Navigation, DollarSign, Share2, Download, ExternalLink, Compass, Info, ListFilter, Map as MapIcon, Maximize2, Minimize2, Layers, Plus, Trash2, Globe, Lock, Edit3, ArrowUp, ArrowDown, AlertTriangle, RefreshCw, MessageSquare } from 'lucide-react';
import { findTimeConflict, suggestNextFreeTime, hasTimeOrderMismatch, normalizeHHMM } from '../../utils/itineraryTimeUtils';
import { getItineraryDayCount } from '../../utils/itineraryDuration';
import { ItineraryExportModal } from './ItineraryExportModal';
import { ItineraryShareModal } from './ItineraryShareModal';
import { EditItineraryModal } from './EditItineraryModal';
import { ItineraryExpensesMembersPanel } from './ItineraryExpensesMembersPanel';
import { SelectMenu } from '../common/SelectMenu';
import { AddToTripModal } from '../../pages/user/Explore/components/AddToTripModal';
import { itineraryApi, placeApi, chatApi } from '../../services/api';

// Tọa độ trung tâm các tỉnh/thành phố du lịch chính tại Việt Nam
const VIETNAM_COORDINATES = {
  'đà nẵng': { lat: 16.0544, lng: 108.2022, zoom: 12 },
  'sơn trà': { lat: 16.1006, lng: 108.2778, zoom: 12 },
  'bán đảo sơn trà': { lat: 16.1006, lng: 108.2778, zoom: 12 },
  'ngũ hành sơn': { lat: 16.0042, lng: 108.2611, zoom: 13 },
  'hải châu': { lat: 16.0689, lng: 108.2142, zoom: 13 },
  'thanh khê': { lat: 16.0610, lng: 108.1880, zoom: 13 },
  'liên chiểu': { lat: 16.0833, lng: 108.1333, zoom: 12 },
  'cẩm lệ': { lat: 16.0167, lng: 108.2000, zoom: 13 },
  'hòa vang': { lat: 16.0167, lng: 108.0667, zoom: 11 },
  'hà nội': { lat: 21.0285, lng: 105.8542, zoom: 12 },
  'hà tĩnh': { lat: 18.3436, lng: 105.9057, zoom: 11 },
  'đà lạt': { lat: 11.9404, lng: 108.4583, zoom: 12 },
  'lâm đồng': { lat: 11.9404, lng: 108.4583, zoom: 11 },
  'nha trang': { lat: 12.2388, lng: 109.1967, zoom: 12 },
  'khánh hòa': { lat: 12.2388, lng: 109.1967, zoom: 11 },
  'phú quốc': { lat: 10.2899, lng: 103.9840, zoom: 11 },
  'kiên giang': { lat: 10.0125, lng: 105.0809, zoom: 11 },
  'sa pa': { lat: 22.3364, lng: 103.8438, zoom: 12 },
  'lào cai': { lat: 22.4856, lng: 103.9707, zoom: 11 },
  'ninh bình': { lat: 20.2506, lng: 105.9744, zoom: 12 },
  'hạ long': { lat: 20.9505, lng: 107.0734, zoom: 12 },
  'quảng ninh': { lat: 21.0069, lng: 107.2925, zoom: 10 },
  'hội an': { lat: 15.8801, lng: 108.3380, zoom: 13 },
  'quảng nam': { lat: 15.5894, lng: 108.1500, zoom: 11 },
  'huế': { lat: 16.4637, lng: 107.5909, zoom: 12 },
  'thừa thiên huế': { lat: 16.4637, lng: 107.5909, zoom: 11 },
  'tp hồ chí minh': { lat: 10.8231, lng: 106.6297, zoom: 12 },
  'sài gòn': { lat: 10.8231, lng: 106.6297, zoom: 12 },
  'hồ chí minh': { lat: 10.8231, lng: 106.6297, zoom: 12 },
  'hà giang': { lat: 22.8233, lng: 104.9839, zoom: 11 },
  'cao bằng': { lat: 22.6666, lng: 106.2639, zoom: 11 },
  'quy nhơn': { lat: 13.7820, lng: 109.2197, zoom: 12 },
  'bình định': { lat: 14.1667, lng: 108.9000, zoom: 10 },
  'phú yên': { lat: 13.0882, lng: 109.0929, zoom: 11 },
  'buôn ma thuột': { lat: 12.6667, lng: 108.0500, zoom: 12 },
  'đắk lắk': { lat: 12.6667, lng: 108.0500, zoom: 11 },
  'vũng tàu': { lat: 10.3460, lng: 107.0843, zoom: 12 },
  'bà rịa vũng tàu': { lat: 10.3460, lng: 107.0843, zoom: 11 },
  'côn đảo': { lat: 8.6835, lng: 106.6074, zoom: 12 },
  'cần thơ': { lat: 10.0452, lng: 105.7469, zoom: 12 },
  'mũi né': { lat: 10.9333, lng: 108.2833, zoom: 12 },
  'phan thiết': { lat: 10.9804, lng: 108.2615, zoom: 12 },
  'bình thuận': { lat: 10.9804, lng: 108.2615, zoom: 11 },
  'bảo lộc': { lat: 11.5478, lng: 107.8067, zoom: 12 },
  'nghệ an': { lat: 18.6734, lng: 105.6813, zoom: 11 },
  'vinh': { lat: 18.6734, lng: 105.6813, zoom: 12 },
  'thanh hóa': { lat: 19.8067, lng: 105.7852, zoom: 11 },
  'quảng bình': { lat: 17.4690, lng: 106.6200, zoom: 11 },
  'mù cang chải': { lat: 21.8488, lng: 104.0863, zoom: 12 },
  'yên bái': { lat: 21.7167, lng: 104.9000, zoom: 11 },
  'mộc châu': { lat: 20.8439, lng: 104.6534, zoom: 12 },
  'sơn la': { lat: 21.3256, lng: 103.9189, zoom: 11 },
  'mai châu': { lat: 20.6622, lng: 105.0847, zoom: 12 },
  'hòa bình': { lat: 20.8167, lng: 105.3333, zoom: 11 },
  'tam đảo': { lat: 21.4589, lng: 105.6483, zoom: 13 },
  'vĩnh phúc': { lat: 21.3089, lng: 105.6044, zoom: 11 },
  'đồng nai': { lat: 10.9574, lng: 106.8427, zoom: 11 },
  'biên hòa': { lat: 10.9574, lng: 106.8427, zoom: 12 },
  'long khánh': { lat: 10.9355, lng: 107.2430, zoom: 12 },
  'cát tiên': { lat: 11.4239, lng: 107.4286, zoom: 12 },
  'bình dương': { lat: 11.1730, lng: 106.6714, zoom: 11 },
  'thủ dầu một': { lat: 10.9804, lng: 106.6519, zoom: 12 },
  'tây ninh': { lat: 11.3352, lng: 106.1099, zoom: 11 },
  'bình phước': { lat: 11.7512, lng: 106.7235, zoom: 11 },
  'long an': { lat: 10.5330, lng: 106.4053, zoom: 11 },
  'tiền giang': { lat: 10.3600, lng: 106.3600, zoom: 11 },
  'mỹ tho': { lat: 10.3600, lng: 106.3600, zoom: 12 },
  'bến tre': { lat: 10.2434, lng: 106.3756, zoom: 11 },
  'vĩnh long': { lat: 10.2537, lng: 105.9722, zoom: 11 },
  'đồng tháp': { lat: 10.4592, lng: 105.6329, zoom: 11 },
  'an giang': { lat: 10.5216, lng: 105.1259, zoom: 11 },
  'châu đốc': { lat: 10.7037, lng: 105.1180, zoom: 12 },
  'cà mau': { lat: 9.1768, lng: 105.1524, zoom: 11 },
  'bạc liêu': { lat: 9.2941, lng: 105.7278, zoom: 11 },
  'sóc trăng': { lat: 9.6025, lng: 105.9739, zoom: 11 },
  'trà vinh': { lat: 9.9347, lng: 106.3453, zoom: 11 },
  'hậu giang': { lat: 9.7845, lng: 105.4701, zoom: 11 },
  'ninh thuận': { lat: 11.5646, lng: 108.9886, zoom: 11 },
  'phan rang': { lat: 11.5646, lng: 108.9886, zoom: 12 },
  'gia lai': { lat: 13.9833, lng: 108.0000, zoom: 11 },
  'pleiku': { lat: 13.9833, lng: 108.0000, zoom: 12 },
  'kon tum': { lat: 14.3545, lng: 108.0076, zoom: 11 },
  'măng đen': { lat: 14.6020, lng: 108.2886, zoom: 12 },
  'đắk nông': { lat: 12.0033, lng: 107.6907, zoom: 11 },
  'quảng trị': { lat: 16.8163, lng: 107.1003, zoom: 11 },
  'quảng ngãi': { lat: 15.1205, lng: 108.7923, zoom: 11 },
  'lý sơn': { lat: 15.3806, lng: 109.1156, zoom: 13 },
  'phú thọ': { lat: 21.3227, lng: 105.4020, zoom: 11 },
  'thái nguyên': { lat: 21.5942, lng: 105.8482, zoom: 11 },
  'bắc giang': { lat: 21.2731, lng: 106.1946, zoom: 11 },
  'bắc ninh': { lat: 21.1861, lng: 106.0763, zoom: 11 },
  'hải dương': { lat: 20.9373, lng: 106.3146, zoom: 11 },
  'hải phòng': { lat: 20.8449, lng: 106.6881, zoom: 12 },
  'cát bà': { lat: 20.7272, lng: 107.0481, zoom: 12 },
  'hưng yên': { lat: 20.6464, lng: 106.0511, zoom: 11 },
  'nam định': { lat: 20.4388, lng: 106.1621, zoom: 11 },
  'thái bình': { lat: 20.4463, lng: 106.3366, zoom: 11 },
  'hà nam': { lat: 20.5453, lng: 105.9122, zoom: 11 },
  'lạng sơn': { lat: 21.8537, lng: 106.7615, zoom: 11 },
  'tuyên quang': { lat: 21.8236, lng: 105.2142, zoom: 11 },
  'bắc kạn': { lat: 22.1470, lng: 105.8348, zoom: 11 },
  'điện biên': { lat: 21.3860, lng: 103.0230, zoom: 11 },
  'lai châu': { lat: 22.3964, lng: 103.4582, zoom: 11 }
};

// Từ điển tọa độ GPS thực tế có thật 100% của danh lam, di tích và điểm ẩm thực nổi tiếng tại Việt Nam
const VIETNAM_LANDMARKS = {
  // === HÀ TĨNH & CÁC HUYỆN (THẠCH HÀ, CAN LỘC, KỲ ANH, CẨM XUYÊN...) ===
  'biển thạch hải': { lat: 18.3667, lng: 105.9917, address: 'Bãi biển Thạch Hải, Huyện Thạch Hà, Hà Tĩnh' },
  'thạch hải': { lat: 18.3667, lng: 105.9917, address: 'Bãi biển Thạch Hải, Huyện Thạch Hà, Hà Tĩnh' },
  'khu sinh thái quỳnh viên': { lat: 18.3972, lng: 106.0125, address: 'Khu du lịch Quỳnh Viên, Thạch Hải, Huyện Thạch Hà, Hà Tĩnh' },
  'quỳnh viên': { lat: 18.3972, lng: 106.0125, address: 'Khu du lịch Quỳnh Viên, Thạch Hải, Thạch Hà, Hà Tĩnh' },
  'đền lê khôi': { lat: 18.4056, lng: 106.0167, address: 'Đền Chiêu Trưng Đại Vương Lê Khôi, Núi Long Ngâm, Thạch Hà, Hà Tĩnh' },
  'đền chiêu trưng lê khôi': { lat: 18.4056, lng: 106.0167, address: 'Đền Chiêu Trưng Đại Vương Lê Khôi, Núi Long Ngâm, Thạch Hà, Hà Tĩnh' },
  'chùa tượng sơn': { lat: 18.3222, lng: 105.8167, address: 'Chùa Tượng Sơn, Xã Sơn Giang, Huyện Thạch Hà, Hà Tĩnh' },
  'tượng sơn': { lat: 18.3222, lng: 105.8167, address: 'Chùa Tượng Sơn, Huyện Thạch Hà, Hà Tĩnh' },
  'hồ khe xai': { lat: 18.2583, lng: 105.7833, address: 'Hồ Khe Xai, Xã Thạch Xuân, Huyện Thạch Hà, Hà Tĩnh' },
  'khe xai': { lat: 18.2583, lng: 105.7833, address: 'Hồ Khe Xai, Xã Thạch Xuân, Huyện Thạch Hà, Hà Tĩnh' },
  'chợ cày': { lat: 18.3422, lng: 105.8544, address: 'Chợ Cày, Thị trấn Thạch Hà, Huyện Thạch Hà, Hà Tĩnh' },
  'thị trấn thạch hà': { lat: 18.3417, lng: 105.8500, address: 'Thị trấn Thạch Hà, Huyện Thạch Hà, Hà Tĩnh' },
  'thạch hà': { lat: 18.3417, lng: 105.8500, address: 'Huyện Thạch Hà, Hà Tĩnh' },
  'đền nguyễn thiếp': { lat: 18.3180, lng: 105.8350, address: 'Đền thờ La Sơn Phu Tử Nguyễn Thiếp, Thạch Hà, Hà Tĩnh' },
  'bánh cuốn ram giò thạch hà': { lat: 18.3410, lng: 105.8530, address: 'Đường Lý Tự Trọng, Thị trấn Thạch Hà, Hà Tĩnh' },
  'chùa hương tích': { lat: 18.4967, lng: 105.8617, address: 'Xã Thiên Lộc, Huyện Can Lộc, Hà Tĩnh' },
  'hương tích': { lat: 18.4967, lng: 105.8617, address: 'Xã Thiên Lộc, Huyện Can Lộc, Hà Tĩnh' },
  'ngã ba đồng lộc': { lat: 18.3375, lng: 105.7161, address: 'Thị trấn Đồng Lộc, Huyện Can Lộc, Hà Tĩnh' },
  'đồng lộc': { lat: 18.3375, lng: 105.7161, address: 'Thị trấn Đồng Lộc, Huyện Can Lộc, Hà Tĩnh' },
  'biển thiên cầm': { lat: 18.2783, lng: 106.0125, address: 'Thị trấn Thiên Cầm, Huyện Cẩm Xuyên, Hà Tĩnh' },
  'thiên cầm': { lat: 18.2783, lng: 106.0125, address: 'Thị trấn Thiên Cầm, Huyện Cẩm Xuyên, Hà Tĩnh' },
  'biển kỳ xuân': { lat: 18.0683, lng: 106.3361, address: 'Xã Kỳ Xuân, Huyện Kỳ Anh, Hà Tĩnh' },
  'kỳ xuân': { lat: 18.0683, lng: 106.3361, address: 'Xã Kỳ Xuân, Huyện Kỳ Anh, Hà Tĩnh' },
  'hồ kẻ gỗ': { lat: 18.1883, lng: 105.9133, address: 'Xã Cẩm Mỹ, Huyện Cẩm Xuyên, Hà Tĩnh' },
  'kẻ gỗ': { lat: 18.1883, lng: 105.9133, address: 'Xã Cẩm Mỹ, Huyện Cẩm Xuyên, Hà Tĩnh' },
  'vinpearl cửa sót': { lat: 18.4722, lng: 105.9189, address: 'Xã Thịnh Lộc, Huyện Lộc Hà, Hà Tĩnh' },
  'cửa sót': { lat: 18.4722, lng: 105.9189, address: 'Xã Thịnh Lộc, Huyện Lộc Hà, Hà Tĩnh' },
  'khu lưu niệm nguyễn du': { lat: 18.6361, lng: 105.7583, address: 'Thị trấn Tiên Điền, Huyện Nghi Xuân, Hà Tĩnh' },
  'tiên điền': { lat: 18.6361, lng: 105.7583, address: 'Thị trấn Tiên Điền, Huyện Nghi Xuân, Hà Tĩnh' },
  'nguyễn du': { lat: 18.6361, lng: 105.7583, address: 'Thị trấn Tiên Điền, Huyện Nghi Xuân, Hà Tĩnh' },
  'cháo canh hoa đô': { lat: 18.3414, lng: 105.9082, address: '19 Nguyễn Công Trứ, TP. Hà Tĩnh' },
  'hoa đô': { lat: 18.3414, lng: 105.9082, address: '19 Nguyễn Công Trứ, TP. Hà Tĩnh' },
  'cháo canh': { lat: 18.3414, lng: 105.9082, address: '19 Nguyễn Công Trứ, TP. Hà Tĩnh' },
  'bánh bèo bà hữu': { lat: 18.3421, lng: 105.9065, address: 'Đường Phan Đình Phùng, TP. Hà Tĩnh' },
  'bà hữu': { lat: 18.3421, lng: 105.9065, address: 'Đường Phan Đình Phùng, TP. Hà Tĩnh' },
  'mực nhảy vũng áng': { lat: 18.0167, lng: 106.4167, address: 'Cảng Vũng Áng, Thị xã Kỳ Anh, Hà Tĩnh' },
  'vũng áng': { lat: 18.0167, lng: 106.4167, address: 'Khu kinh tế Vũng Áng, Thị xã Kỳ Anh, Hà Tĩnh' },
  'đèo ngang': { lat: 17.9739, lng: 106.4678, address: 'Đèo Ngang, Kỳ Anh, Hà Tĩnh' },
  'biển xuân thành': { lat: 18.6750, lng: 105.8250, address: 'Xã Xuân Thành, Huyện Nghi Xuân, Hà Tĩnh' },
  'xuân thành': { lat: 18.6750, lng: 105.8250, address: 'Xã Xuân Thành, Huyện Nghi Xuân, Hà Tĩnh' },
  'thác vũ môn': { lat: 18.1722, lng: 105.6583, address: 'Hương Khê, Hà Tĩnh' },
  'núi hồng lĩnh': { lat: 18.5500, lng: 105.7833, address: 'Hồng Lĩnh, Hà Tĩnh' },
  'hồng lĩnh': { lat: 18.5500, lng: 105.7833, address: 'Thị xã Hồng Lĩnh, Hà Tĩnh' },
  'vincom plaza hà tĩnh': { lat: 18.3428, lng: 105.9042, address: 'Ngã tư Hà Huy Tập - Hàm Nghi, TP. Hà Tĩnh' },
  'chợ hà tĩnh': { lat: 18.3430, lng: 105.9060, address: 'Nam Hà, TP. Hà Tĩnh' },

  // === ĐÀ NẴNG & HỘI AN ===
  'bà nà hills': { lat: 15.9988, lng: 107.9961, address: 'Hòa Vang, Đà Nẵng' },
  'cầu vàng': { lat: 15.9950, lng: 107.9967, address: 'Bà Nà Hills, Đà Nẵng' },
  'cầu rồng': { lat: 16.0611, lng: 108.2272, address: 'Nguyễn Văn Linh, Đà Nẵng' },
  'cầu sông hàn': { lat: 16.0722, lng: 108.2267, address: 'Đà Nẵng' },
  'bán đảo sơn trà': { lat: 16.1167, lng: 108.2833, address: 'Sơn Trà, Đà Nẵng' },
  'chùa linh ứng': { lat: 16.1006, lng: 108.2778, address: 'Bán đảo Sơn Trà, Đà Nẵng' },
  'ngũ hành sơn': { lat: 16.0042, lng: 108.2611, address: 'Ngũ Hành Sơn, Đà Nẵng' },
  'biển mỹ khê': { lat: 16.0594, lng: 108.2464, address: 'Sơn Trà, Đà Nẵng' },
  'chợ cồn': { lat: 16.0689, lng: 108.2142, address: 'Hải Châu, Đà Nẵng' },
  'phố cổ hội an': { lat: 15.8801, lng: 108.3380, address: 'Hội An, Quảng Nam' },
  'chùa cầu': { lat: 15.8772, lng: 108.3261, address: 'Nguyễn Thị Minh Khai, Hội An' },
  'rừng dừa bảy mẫu': { lat: 15.8667, lng: 108.3667, address: 'Cẩm Thanh, Hội An' },

  // === NINH BÌNH ===
  'tràng an': { lat: 20.2536, lng: 105.9022, address: 'Hoa Lư, Ninh Bình' },
  'tam cốc': { lat: 20.2181, lng: 105.9392, address: 'Ninh Hải, Hoa Lư, Ninh Bình' },
  'bích động': { lat: 20.2167, lng: 105.9167, address: 'Hoa Lư, Ninh Bình' },
  'chùa bái đính': { lat: 20.2708, lng: 105.8692, address: 'Gia Viễn, Ninh Bình' },
  'hang múa': { lat: 20.2319, lng: 105.9381, address: 'Ninh Xuân, Hoa Lư, Ninh Bình' },
  'cố đô hoa lư': { lat: 20.2833, lng: 105.9000, address: 'Trường Yên, Hoa Lư, Ninh Bình' },
  'đầm vân long': { lat: 20.3708, lng: 105.8692, address: 'Gia Viễn, Ninh Bình' },

  // === ĐÀ LẠT ===
  'hồ xuân hương': { lat: 11.9408, lng: 108.4458, address: 'Phường 1, Đà Lạt' },
  'quảng trường lâm viên': { lat: 11.9367, lng: 108.4444, address: 'Phường 10, Đà Lạt' },
  'thung lũng tình yêu': { lat: 11.9792, lng: 108.4528, address: 'Mai Anh Đào, Đà Lạt' },
  'langbiang': { lat: 12.0442, lng: 108.4386, address: 'Lạc Dương, Lâm Đồng' },
  'chùa linh phước': { lat: 11.9442, lng: 108.4989, address: 'Trại Mát, Đà Lạt' },
  'chợ đêm đà lạt': { lat: 11.9425, lng: 108.4375, address: 'Nguyễn Thị Minh Khai, Đà Lạt' },
  'thác datanla': { lat: 11.9028, lng: 108.4489, address: 'Đèo Prenn, Đà Lạt' },

  // === SA PA ===
  'fansipan': { lat: 22.3033, lng: 103.7753, address: 'Sa Pa, Lào Cai' },
  'bản cát cát': { lat: 22.3292, lng: 103.8319, address: 'San Sả Hồ, Sa Pa' },
  'núi hàm rồng': { lat: 22.3333, lng: 103.8472, address: 'Trung tâm Sa Pa' },
  'đèo ô quy hồ': { lat: 22.3556, lng: 103.7667, address: 'Sa Pa, Lào Cai' },
  'thác bạc': { lat: 22.3611, lng: 103.7750, address: 'San Sả Hồ, Sa Pa' },

  // === PHÚ QUỐC ===
  'bãi sao': { lat: 10.0547, lng: 104.0322, address: 'An Thới, Phú Quốc' },
  'vinwonders phú quốc': { lat: 10.3342, lng: 103.8569, address: 'Gành Dầu, Phú Quốc' },
  'grand world': { lat: 10.3236, lng: 103.8572, address: 'Gành Dầu, Phú Quốc' },
  'hòn thơm': { lat: 9.9575, lng: 104.0194, address: 'An Thới, Phú Quốc' },
  'chợ đêm phú quốc': { lat: 10.2172, lng: 103.9592, address: 'Dương Đông, Phú Quốc' }
};

// Tọa độ các huyện/thị xã phổ biến
const VIETNAM_DISTRICTS = {
  'can lộc': { lat: 18.4500, lng: 105.7800 },
  'cẩm xuyên': { lat: 18.2500, lng: 105.9500 },
  'kỳ anh': { lat: 18.0500, lng: 106.3000 },
  'nghi xuân': { lat: 18.6200, lng: 105.7600 },
  'lộc hà': { lat: 18.4600, lng: 105.9000 },
  'thạch hà': { lat: 18.3300, lng: 105.8400 },
  'hương khê': { lat: 18.1800, lng: 105.7000 },
  'hương sơn': { lat: 18.5000, lng: 105.3200 },
  'đức thọ': { lat: 18.5200, lng: 105.5800 },
  'hồng lĩnh': { lat: 18.5500, lng: 105.7833 }
};

// Chuẩn hóa loại bỏ các từ tiền tố chung chung để tìm kiếm chính xác
const getCleanPlaceName = (raw) => {
  if (!raw) return '';
  return raw
    .replace(/^(thưởng thức|khám phá|chiêm bái|tham quan|check-in|chinh phục|thăm|dạo quanh|trải nghiệm|thư giãn tại|ghé thăm|thưởng ngoạn|ăn sáng tại|ăn trưa tại|ăn tối tại)\s+/i, '')
    .split(' tại ')[0]
    .split(' - ')[0]
    .replace(/[–—].*$/, '')
    .trim();
};

const stripDiacritics = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const getDestinationCoordinates = (destName, activities = []) => {
  if (destName) {
    const clean = destName.toLowerCase().trim();
    const cleanNoAccent = stripDiacritics(clean);
    for (const [key, coords] of Object.entries(VIETNAM_COORDINATES)) {
      const keyNoAccent = stripDiacritics(key);
      if (
        clean.includes(key) ||
        key.includes(clean) ||
        cleanNoAccent.includes(keyNoAccent) ||
        (cleanNoAccent.length >= 4 && keyNoAccent.includes(cleanNoAccent))
      ) {
        return coords;
      }
    }
  }

  // Fallback thông minh: lấy tâm tọa độ hợp lệ từ các điểm dừng trong lịch trình (nếu có)
  if (Array.isArray(activities) && activities.length > 0) {
    const valid = activities
      .map((a) => ({
        lat: parseFloat(a?.lat ?? a?.latitude),
        lng: parseFloat(a?.lng ?? a?.longitude),
      }))
      .filter((p) => !isNaN(p.lat) && !isNaN(p.lng) && p.lat >= 8.0 && p.lat <= 24.0 && p.lng >= 102.0 && p.lng <= 110.0);
    if (valid.length > 0) {
      const avgLat = valid.reduce((s, p) => s + p.lat, 0) / valid.length;
      const avgLng = valid.reduce((s, p) => s + p.lng, 0) / valid.length;
      return { lat: avgLat, lng: avgLng, zoom: 12 };
    }
  }

  return { lat: 16.0544, lng: 108.2022, zoom: 12 };
};

// Kiểm tra tọa độ có nằm trong bán kính hợp lý quanh điểm đến chính hay không (tránh khớp nhầm sang tỉnh khác như Hà Tĩnh)
const isReasonableNearDestination = (lat, lng, baseCoords, destinationName = '') => {
  if (!baseCoords || typeof baseCoords.lat !== 'number' || typeof baseCoords.lng !== 'number') return true;
  const maxDelta = /[-,&]/.test(String(destinationName).replace(/,\s*Việt Nam/i, '')) ? 2.5 : 1.5;
  return Math.abs(lat - baseCoords.lat) <= maxDelta && Math.abs(lng - baseCoords.lng) <= maxDelta;
};

const normalizeMatchName = (str = '', destinationName = '') => {
  let s = String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const destNorm = String(destinationName || '')
    .replace(/,\s*Việt Nam\s*$/i, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (destNorm && s.endsWith(` ${destNorm}`) && s.length > destNorm.length + 4) {
    s = s.slice(0, -(destNorm.length + 1)).trim();
  }
  return s;
};

// Tra cứu địa điểm khớp đúng tên trong CSDL (tuyệt đối không lấy bừa địa điểm không liên quan)
const findPlaceInDb = (act, dbPlaces, baseCoords, destinationName) => {
  if (!Array.isArray(dbPlaces) || dbPlaces.length === 0) return null;
  const extractCoords = (p) => {
    const lat = parseFloat(p?.latitude ?? p?.lat);
    const lng = parseFloat(p?.longitude ?? p?.lng);
    if (
      !isNaN(lat) && !isNaN(lng) &&
      lat >= 8.0 && lat <= 24.0 && lng >= 102.0 && lng <= 110.0 &&
      isReasonableNearDestination(lat, lng, baseCoords, destinationName)
    ) {
      return { lat, lng, isExact: true, matchedAddress: p.address || '' };
    }
    return null;
  };
  if (act?.placeId != null) {
    const byId = dbPlaces.find((p) => String(p.id) === String(act.placeId));
    const c = byId ? extractCoords(byId) : null;
    if (c) return c;
  }
  const candNorm = normalizeMatchName(getCleanPlaceName(act?.location || act?.title), destinationName);
  if (candNorm.length < 4) return null;
  for (const p of dbPlaces) {
    const pNorm = normalizeMatchName(p?.name || '', destinationName);
    if (pNorm.length < 4) continue;
    if (pNorm === candNorm || (candNorm.length >= 7 && (pNorm.includes(candNorm) || candNorm.includes(pNorm)))) {
      const c = extractCoords(p);
      if (c) return c;
    }
  }
  return null;
};

// Tra cứu tọa độ đã lưu từ kết quả AI lúc tạo lịch trình hoặc geocode Photon trước đó
const findAiCachedCoords = (act, destinationName, baseCoords, photonCache = {}) => {
  try {
    const aiCache = JSON.parse(localStorage.getItem('wayfare_ai_coords_v1') || '{}');
    const destClean = String(destinationName || '').replace(/,\s*Việt Nam\s*$/i, '').trim().toLowerCase();
    const candidates = [
      String(act?.location || '').trim().toLowerCase(),
      String(act?.title || '').trim().toLowerCase(),
      getCleanPlaceName(act?.location || act?.title).toLowerCase().trim()
    ].filter(Boolean);
    for (const name of candidates) {
      const key = `${name}|${destClean}`;
      const hit = aiCache[key] || photonCache[key];
      if (hit && isReasonableNearDestination(hit.lat, hit.lng, baseCoords, destinationName)) {
        return { lat: hit.lat, lng: hit.lng, isExact: true, matchedAddress: hit.address || '' };
      }
    }
  } catch {
    // ignore
  }
  return null;
};

// Xác định tọa độ thực tế có thật 100% của từng hoạt động
const resolvePlaceCoordinates = (act, destinationName, baseCoords, dbPlaces = [], photonCache = {}) => {
  // 1. Nếu đã có tọa độ GPS hợp lệ (trong lãnh thổ Việt Nam và hợp lý với điểm đến)
  const actLat = parseFloat(act.lat || act.latitude);
  const actLng = parseFloat(act.lng || act.longitude);
  if (
    !isNaN(actLat) && !isNaN(actLng) &&
    actLat >= 8.0 && actLat <= 24.0 && actLng >= 102.0 && actLng <= 110.0 &&
    isReasonableNearDestination(actLat, actLng, baseCoords, destinationName)
  ) {
    return { lat: actLat, lng: actLng, isExact: true };
  }

  // 2. Tra cứu trong CSDL địa điểm (chỉ lấy khi trùng khớp tên địa điểm)
  const dbMatch = findPlaceInDb(act, dbPlaces, baseCoords, destinationName);
  if (dbMatch) {
    return dbMatch;
  }

  // 3. Tra cứu tọa độ đã nhận từ AI hoặc cache Photon
  const aiMatch = findAiCachedCoords(act, destinationName, baseCoords, photonCache);
  if (aiMatch) {
    return aiMatch;
  }

  // 4. Tra cứu từ điển danh lam thắng cảnh / quán ăn có thật
  const cleanName = getCleanPlaceName(act.location || act.title).toLowerCase().trim();
  const rawTitle = (act.title || '').toLowerCase().trim();
  const rawAddress = (act.address || '').toLowerCase().trim();
  const rawLoc = (act.location || '').toLowerCase().trim();

  // Bắt buộc chuỗi tìm kiếm phải đủ dài để không khớp nhầm chuỗi ngắn (vd: "biển" khớp "biển thạch hải")
  for (const [key, coords] of Object.entries(VIETNAM_LANDMARKS)) {
    const k = key.toLowerCase().trim();
    if (k.length < 4) continue;
    if (!isReasonableNearDestination(coords.lat, coords.lng, baseCoords, destinationName)) continue;

    const isMatch =
      (cleanName.length >= 4 && (cleanName.includes(k) || (cleanName.length >= 8 && k.includes(cleanName)))) ||
      (rawLoc.length >= 4 && (rawLoc.includes(k) || (rawLoc.length >= 8 && k.includes(rawLoc)))) ||
      (rawTitle.length >= 4 && rawTitle.includes(k)) ||
      (rawAddress.length >= 4 && rawAddress.includes(k));

    if (isMatch) {
      return { lat: coords.lat, lng: coords.lng, isExact: true, matchedAddress: coords.address };
    }
  }

  // 5. Fallback theo quận/huyện (nếu có trong địa chỉ) hoặc tâm điểm đến để luôn hiện đủ trạm trên bản đồ mini
  const destClean = String(destinationName || '').replace(/,\s*Việt Nam\s*$/i, '').trim().toLowerCase();
  const geoKey = cleanName ? `${cleanName}|${destClean}` : null;

  for (const [distKey, distCoords] of Object.entries(VIETNAM_DISTRICTS)) {
    const dk = distKey.toLowerCase().trim();
    if (
      dk.length >= 4 &&
      isReasonableNearDestination(distCoords.lat, distCoords.lng, baseCoords, destinationName) &&
      (rawAddress.includes(dk) || rawTitle.includes(dk) || rawLoc.includes(dk))
    ) {
      return { lat: distCoords.lat, lng: distCoords.lng, isExact: false, geoKey };
    }
  }

  return { lat: baseCoords.lat, lng: baseCoords.lng, isExact: false, geoKey };
};

// Component điều khiển camera bản đồ khi danh sách điểm hoặc tab thay đổi
function MapController({ points, selectedPoint, triggerResize }) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => clearTimeout(timer);
  }, [map, triggerResize]);

  useEffect(() => {
    if (selectedPoint && selectedPoint.lat && selectedPoint.lng) {
      map.flyTo([selectedPoint.lat, selectedPoint.lng], 14, { duration: 0.8 });
    } else if (points && points.length > 0) {
      const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
    }
  }, [points, selectedPoint, map]);

  return null;
}

// Icon ghim số thứ tự trạm dừng (1, 2, 3...)
const createNumberedMarkerIcon = (num, isHighlighted) => {
  return L.divIcon({
    className: 'custom-route-pin',
    html: `
      <div style="
        display: flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: ${isHighlighted ? '#B0522F' : '#1E1A15'};
        color: #ffffff;
        font-weight: 800;
        font-size: 14px;
        border: 2px solid #ffffff;
        box-shadow: 0 3px 8px rgba(0,0,0,0.3);
        cursor: pointer;
        transition: transform 0.2s ease;
      ">
        ${num}
      </div>
    `,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -13]
  });
};

export const ItineraryDetailModal = ({ itinerary, onClose, onUpdate, readOnly = false, adminView = false }) => {
  const toast = useToast();
  const {
    places: dbPlaces = [],
    itineraries: myItineraries,
    isLoggedIn,
    currentUser,
    setIsAuthModalOpen,
    setAuthMode,
    fetchItineraries,
    createManualItinerary
  } = useApp();
  const [cityDbPlaces, setCityDbPlaces] = useState([]);
  const [photonCache, setPhotonCache] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('wayfare_geo_cache_v1') || '{}');
    } catch {
      return {};
    }
  });
  const [mapSyncTick, setMapSyncTick] = useState(0);
  const [isRefreshingMap, setIsRefreshingMap] = useState(false);
  const photonAttemptedRef = React.useRef(new Set());
  const [addToTripItem, setAddToTripItem] = useState(null);

  // Kiểm tra quyền sở hữu: chỉ chủ sở hữu (và không ở chế độ readOnly) mới thấy các nút chỉnh sửa / sắp xếp / xóa / đổi quyền riêng tư
  const isOwner = useMemo(() => {
    if (readOnly) return false;
    if (!currentUser || !itinerary) return false;
    if (itinerary.creatorId != null && currentUser.id != null) {
      return String(itinerary.creatorId) === String(currentUser.id);
    }
    if (itinerary.userId != null && currentUser.id != null) {
      return String(itinerary.userId) === String(currentUser.id);
    }
    if (itinerary.creatorEmail && currentUser.email) {
      return itinerary.creatorEmail.toLowerCase() === currentUser.email.toLowerCase();
    }
    if (Array.isArray(myItineraries) && itinerary.id != null) {
      return myItineraries.some((m) => String(m.id) === String(itinerary.id));
    }
    return false;
  }, [readOnly, currentUser, itinerary, myItineraries]);

  // Đồng bộ danh sách thành viên trực tiếp từ CSDL MySQL (Single Source of Truth)
  // để khi OWNER vừa cấp quyền EDITOR/VIEWER hoặc mở từ Cộng đồng/Hồ sơ, quyền sửa cập nhật ngay.
  const [fetchedMembers, setFetchedMembers] = useState(null);
  useEffect(() => {
    let active = true;
    const rawId = itinerary?.id;
    const isNumericId = rawId != null && /^\d+$/.test(String(rawId));
    if (adminView || !currentUser?.email || !isNumericId) {
      setFetchedMembers(null);
      return;
    }
    itineraryApi.getItineraryById(rawId, currentUser.email)
      .then((detail) => {
        if (!active || !detail) return;
        setFetchedMembers(Array.isArray(detail.members) ? detail.members : []);
      })
      .catch(() => {
        if (active) setFetchedMembers(null);
      });
    return () => { active = false; };
  }, [adminView, currentUser?.email, itinerary?.id]);

  const effectiveMembers = useMemo(() => {
    if (Array.isArray(fetchedMembers)) return fetchedMembers;
    return Array.isArray(itinerary?.members) ? itinerary.members : [];
  }, [fetchedMembers, itinerary?.members]);

  // Thành viên thuộc chuyến đi (OWNER / EDITOR / VIEWER)
  const isMember = useMemo(() => {
    if (!currentUser) return false;
    return effectiveMembers.some((m) => {
      const sameId = m.userId != null && currentUser.id != null && String(m.userId) === String(currentUser.id);
      const sameEmail = m.email && currentUser.email && m.email.toLowerCase() === currentUser.email.toLowerCase();
      return sameId || sameEmail;
    });
  }, [currentUser, effectiveMembers]);

  // Thành viên có quyền EDITOR được thêm/sửa/xóa/sắp xếp các điểm dừng (kể cả khi mở từ Cộng đồng/Hồ sơ)
  const isEditor = useMemo(() => {
    if (adminView || !currentUser) return false;
    return effectiveMembers.some((m) => {
      const sameId = m.userId != null && currentUser.id != null && String(m.userId) === String(currentUser.id);
      const sameEmail = m.email && currentUser.email && m.email.toLowerCase() === currentUser.email.toLowerCase();
      return (sameId || sameEmail) && String(m.role || '').toUpperCase() === 'EDITOR';
    });
  }, [adminView, currentUser, effectiveMembers]);

  const canEditDetails = !adminView && (isOwner || isEditor);
  // Tab chính của modal: 'schedule' (Lịch trình) | 'expenses' (Chi tiêu) | 'members' (Bạn đồng hành)
  const [sectionTab, setSectionTab] = useState('schedule');
  // 'all' hoặc index 0, 1, 2...
  const [activeTab, setActiveTab] = useState('all');
  // Chế độ xem trên Mobile & Tablet (< 1024px): 'timeline' (Lịch trình) hoặc 'map' (Bản đồ & Lộ trình)
  const [mobileTab, setMobileTab] = useState('timeline');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [selectedMapPoint, setSelectedMapPoint] = useState(null);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [mapLayer, setMapLayer] = useState('standard'); // 'standard' | 'satellite' | 'topo'
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isOpeningChat, setIsOpeningChat] = useState(false);
  const navigate = useNavigate();

  const handleOpenItineraryChat = async () => {
    if (!itinerary?.id || isOpeningChat) return;
    if (!currentUser) {
      toast.error('Vui lòng đăng nhập để mở nhóm chat chuyến đi.');
      return;
    }
    setIsOpeningChat(true);
    try {
      const room = await chatApi.openItineraryRoom(itinerary.id, currentUser.email);
      if (room?.id) {
        toast.success(`Đã mở nhóm chat: ${room.name || itinerary.title}`);
        onClose?.();
        navigate(`/messages?roomId=${room.id}`);
      } else {
        toast.error('Không thể mở nhóm chat cho lịch trình này.');
      }
    } catch (err) {
      const msg = err?.message || 'Bạn cần là thành viên của lịch trình để tham gia nhóm chat.';
      toast.error(msg);
      if (msg.includes('2 thành viên')) {
        setSectionTab('members');
      }
    } finally {
      setIsOpeningChat(false);
    }
  };

  const handleToggleVisibility = async () => {
    if (!itinerary?.id) return;
    setIsTogglingVisibility(true);
    try {
      const newStatus = !(itinerary.isPublic !== false);
      const updated = await itineraryApi.toggleVisibility(itinerary.id, newStatus);
      toast.showSuccess(newStatus ? 'Đã chuyển sang chế độ CÔNG KHAI!' : 'Đã chuyển sang chế độ RIÊNG TƯ!');
      if (onUpdate) {
        onUpdate({ ...itinerary, isPublic: updated.isPublic });
      }
    } catch (err) {
      toast.showError('Lỗi cập nhật hiển thị: ' + (err.message || 'Thất bại'));
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  // Quản lý thêm / sửa hoạt động tự điền
  const [addingDayNumber, setAddingDayNumber] = useState(null);
  const [editingActivityId, setEditingActivityId] = useState(null);
  const [newActTime, setNewActTime] = useState('');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActLocation, setNewActLocation] = useState('');
  const [newActCategory, setNewActCategory] = useState('Tham quan');
  const [newActCost, setNewActCost] = useState('');
  const [newActNote, setNewActNote] = useState('');

  const handleStartEditActivity = (dayNumber, act) => {
    setEditingActivityId(act.id || act.title);
    setAddingDayNumber(dayNumber);
    setNewActTime(act.time || '08:30');
    setNewActTitle(act.title || '');
    setNewActLocation(act.location || act.address || '');
    setNewActCategory(act.category || 'Tham quan');
    setNewActCost(act.cost ? String(act.cost) : '');
    setNewActNote(act.note || act.tips || '');
  };

  const handleCancelActivityForm = () => {
    setAddingDayNumber(null);
    setEditingActivityId(null);
    setNewActTime('');
    setNewActTitle('');
    setNewActLocation('');
    setNewActCost('');
    setNewActNote('');
  };

  const renderActivityForm = (targetDayNum) => {
    const normalizedActTime = normalizeHHMM(newActTime);
    const actTimeConflict = normalizedActTime
      ? findTimeConflict(currentDays, targetDayNum, normalizedActTime, editingActivityId)
      : null;
    const suggestedFree = actTimeConflict
      ? suggestNextFreeTime(currentDays, targetDayNum, normalizedActTime, editingActivityId)
      : null;
    const quickTimeOptions = ['08:30', '10:00', '14:00', '16:00', '18:30', '20:00'];
    const fieldClass =
      'w-full h-9 px-2.5 rounded-md border border-ink-200 bg-white text-sm text-slate-800 outline-none focus:border-clay-500';
    const labelClass = 'text-xs font-semibold text-slate-500 block mb-0.5';
    return (
    <div className="p-2.5 rounded-xl bg-white border border-ink-200 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-sm text-slate-800 flex items-center gap-1">
          {editingActivityId ? <Edit3 className="w-3.5 h-3.5 text-clay-600 shrink-0" /> : <Plus className="w-3.5 h-3.5 text-clay-600 shrink-0" />}
          <span>{editingActivityId ? `Sửa hoạt động · Ngày ${targetDayNum}` : `Thêm hoạt động · Ngày ${targetDayNum}`}</span>
        </span>
        <button
          type="button"
          onClick={handleCancelActivityForm}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-clay-50 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <div>
          <label className={labelClass}>Giờ</label>
          <input
            type="time"
            value={newActTime}
            onChange={(e) => setNewActTime(e.target.value)}
            className={`${fieldClass} font-mono ${
              actTimeConflict
                ? 'border-amber-400 bg-amber-50/50 focus:border-amber-500'
                : newActTime && !normalizedActTime
                  ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                  : ''
            }`}
          />
        </div>
        <div className="col-span-2">
          <label className={labelClass}>Tên / điểm đến *</label>
          <input
            type="text"
            placeholder="vd: Ăn sáng..."
            value={newActTitle}
            onChange={(e) => setNewActTitle(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div className="col-span-3 flex flex-wrap items-center gap-1.5 py-0.5">
          <span className="text-[11px] font-medium text-slate-400 mr-0.5">Gợi ý nhanh:</span>
          {quickTimeOptions.map((t) => {
            const isSelected = normalizedActTime === t;
            const chipConflict = findTimeConflict(currentDays, targetDayNum, t, editingActivityId);
            return (
              <button
                key={t}
                type="button"
                onClick={() => setNewActTime(t)}
                title={chipConflict ? `Đã có "${chipConflict.existingTitle}"` : `Chọn giờ ${t}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                  isSelected
                    ? chipConflict
                      ? 'bg-amber-100 border-amber-500 text-amber-900'
                      : 'bg-clay-600 border-clay-600 text-white'
                    : chipConflict
                      ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100/80'
                      : 'bg-white border-ink-200 text-slate-600 hover:border-clay-400 hover:text-clay-700'
                }`}
              >
                {chipConflict && (
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-amber-600' : 'bg-amber-500'}`} />
                )}
                <span>{t}</span>
              </button>
            );
          })}
          {normalizedActTime && !actTimeConflict && (
            <span className="text-[11px] font-medium text-emerald-700 ml-auto">
              ✓ {normalizedActTime} còn trống
            </span>
          )}
        </div>
        <div className="col-span-2">
          <label className={labelClass}>Địa chỉ</label>
          <input
            type="text"
            placeholder={destinationName}
            value={newActLocation}
            onChange={(e) => setNewActLocation(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label className={labelClass}>Chi phí</label>
          <input
            type="text"
            placeholder="25.000đ"
            value={newActCost}
            onChange={(e) => setNewActCost(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label className={labelClass}>Danh mục</label>
          <SelectMenu
            value={newActCategory}
            onChange={(val) => setNewActCategory(val)}
            containerClassName="w-full"
            menuAlign="left"
            ariaLabel="Chọn danh mục hoạt động"
            buttonClassName={`${fieldClass} flex items-center justify-between text-left`}
            options={[
              { value: 'Tham quan', label: 'Tham quan' },
              { value: 'Ẩm thực', label: 'Ẩm thực' },
              { value: 'Nghỉ ngơi', label: 'Nghỉ ngơi' },
              { value: 'Di chuyển', label: 'Di chuyển' },
              { value: 'Mua sắm', label: 'Mua sắm' },
            ]}
          />
        </div>
        <div className="col-span-2">
          <label className={labelClass}>Ghi chú</label>
          <input
            type="text"
            placeholder="Giờ mở cửa, đặt bàn..."
            value={newActNote}
            onChange={(e) => setNewActNote(e.target.value)}
            className={fieldClass}
          />
        </div>
      </div>

      {actTimeConflict && (
        <div className="px-2 py-1.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              Giờ <strong>{actTimeConflict.hhmm}</strong> đã có{' '}
              <strong>"{actTimeConflict.existingTitle}"</strong>
            </span>
          </div>
          {suggestedFree && (
            <button
              type="button"
              onClick={() => setNewActTime(suggestedFree)}
              className="h-7 px-2 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs cursor-pointer shrink-0"
            >
              Đổi {suggestedFree}
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={handleCancelActivityForm}
          className="h-8 px-3 rounded-lg bg-white border border-ink-200 hover:bg-clay-50 text-slate-700 text-sm font-semibold cursor-pointer"
        >
          Hủy
        </button>
        <button
          type="button"
          disabled={!normalizedActTime || Boolean(actTimeConflict)}
          onClick={() => handleSaveNewActivity(targetDayNum)}
          className="h-8 px-3.5 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {editingActivityId ? 'Lưu' : 'Thêm'}
        </button>
      </div>
    </div>
    );
  };

  // Quản lý danh sách ngày linh hoạt (hỗ trợ cả `days` đã map và `details` thô từ API getItineraryById)
  const resolveDays = useCallback((itin) => {
    if (!itin) return [];
    const hasMappedDays = Array.isArray(itin.days) && itin.days.length > 0;
    const rawDetails = Array.isArray(itin.details) ? itin.details : [];

    let targetDaysCount = Math.max(1, getItineraryDayCount(itin));
    if (itin.title) {
      const m = itin.title.match(/(\d+)\s*(?:N|n|ngày|ngay)/i);
      if (m && Number(m[1]) > 0 && Number(m[1]) <= 60) {
        targetDaysCount = Math.max(targetDaysCount, Number(m[1]));
      }
    }

    const dayMap = {};
    for (let i = 1; i <= targetDaysCount; i++) {
      dayMap[i] = {
        dayNumber: i,
        title: `Ngày ${i}: Kế hoạch khám phá ${itin.destination || 'Điểm đến'}`,
        activities: []
      };
    }

    if (hasMappedDays) {
      itin.days.forEach(d => {
        const dNum = d.dayNumber || 1;
        dayMap[dNum] = {
          dayNumber: dNum,
          title: d.title || `Ngày ${dNum}: Kế hoạch khám phá ${itin.destination || 'Điểm đến'}`,
          activities: d.activities || []
        };
      });
    } else if (rawDetails.length > 0) {
      const customTitles = {};
      rawDetails.forEach(d => {
        const dNum = Number(d.dayNumber) || 1;
        if (!dayMap[dNum]) {
          dayMap[dNum] = {
            dayNumber: dNum,
            title: `Ngày ${dNum}: Kế hoạch khám phá ${itin.destination || 'Điểm đến'}`,
            activities: []
          };
        }
        if (d.dayTitle && !customTitles[dNum]) {
          customTitles[dNum] = d.dayTitle.trim();
          dayMap[dNum].title = customTitles[dNum];
        }
        if (d.category === 'Kế hoạch ngày' && d.locationName === d.dayTitle) {
          return;
        }
        dayMap[dNum].activities.push({
          id: d.id,
          placeId: d.placeId ?? null,
          visitOrder: d.visitOrder ?? null,
          time: d.startTime ? String(d.startTime).substring(0, 5) : '08:30',
          title: d.locationName || 'Điểm tham quan',
          location: d.locationName || itin.destination || 'Điểm đến',
          address: d.locationAddress || itin.destination || 'Việt Nam',
          category: d.category || 'Khám phá',
          note: d.note || d.transitInfo || '',
          aiTip: d.aiTip || '',
          cost: d.estimatedCost ? `${Number(d.estimatedCost).toLocaleString('vi-VN')} ₫` : '',
          latitude: d.latitude ?? null,
          longitude: d.longitude ?? null
        });
      });
    }

    return Object.values(dayMap).sort((a, b) => a.dayNumber - b.dayNumber);
  }, []);

  const [currentDays, setCurrentDays] = useState(() => resolveDays(itinerary));

  useEffect(() => {
    if (itinerary) {
      setCurrentDays(resolveDays(itinerary));
    }
  }, [itinerary, resolveDays]);

  const days = currentDays;

  const sortActivitiesByTime = (activities = []) => {
    return [...activities].sort((a, b) => {
      const ta = normalizeHHMM(a?.time || a?.startTime);
      const tb = normalizeHHMM(b?.time || b?.startTime);
      if (ta && tb) return ta.localeCompare(tb);
      if (ta) return -1;
      if (tb) return 1;
      return 0;
    });
  };

  // Thêm / Cập nhật hoạt động vào ngày cụ thể
  const handleSaveNewActivity = async (targetDayNumber) => {
    if (!newActTitle.trim()) {
      toast.showWarning('Vui lòng nhập tên hoạt động hoặc điểm dừng chân!');
      return;
    }

    const trimmedLoc = newActLocation.trim();
    const destText = itinerary?.destination || 'Việt Nam';
    const resolvedAddress = trimmedLoc
      ? (trimmedLoc.toLowerCase().includes(destText.toLowerCase()) ? trimmedLoc : `${trimmedLoc}, ${destText}`)
      : `${destText}, Việt Nam`;

    const activityData = {
      time: newActTime.trim() || '08:30',
      title: newActTitle.trim(),
      location: trimmedLoc || newActTitle.trim(),
      address: resolvedAddress,
      category: newActCategory || 'Tham quan',
      cost: newActCost.trim() || 'Theo chi tiêu',
      note: newActNote.trim() || ''
    };

    const toDbId = (val) => {
      if (val === null || val === undefined || String(val).startsWith('itin-')) return null;
      const n = Number(val);
      return Number.isFinite(n) && n > 0 ? n : null;
    };

    const itineraryDbId = toDbId(itinerary?.id);
    const existingActivity = editingActivityId
      ? currentDays.flatMap((d) => d.activities || []).find((act) => act.id === editingActivityId || act.title === editingActivityId)
      : null;
    const editingDbId = toDbId(editingActivityId) || toDbId(existingActivity?.id) || toDbId(existingActivity?.detailId);

    const timeConflict = findTimeConflict(currentDays, targetDayNumber, activityData.time, editingActivityId);
    if (timeConflict) {
      toast.showWarning(`Khung giờ ${timeConflict.hhmm} của Ngày ${targetDayNumber} đã có hoạt động "${timeConflict.existingTitle}". Vui lòng chọn giờ khác.`);
      return;
    }

    const tm = activityData.time.match(/(\d{1,2})\s*[:hH]\s*(\d{2})/);
    const timeFormatted = tm
      ? `${String(Math.min(23, Math.max(0, Number(tm[1])))).padStart(2, '0')}:${String(Math.min(59, Math.max(0, Number(tm[2])))).padStart(2, '0')}:00`
      : '08:30:00';
    activityData.time = timeFormatted.slice(0, 5);
    const costNum = parseInt(String(activityData.cost || '').replace(/\D/g, ''), 10) || 0;

    let savedDetailFromServer = null;
    try {
      if (itineraryDbId) {
        if (editingActivityId && editingDbId) {
          savedDetailFromServer = await itineraryApi.updateItineraryDetail(editingDbId, {
            dayNumber: targetDayNumber,
            startTime: timeFormatted,
            locationName: activityData.title,
            locationAddress: activityData.address,
            category: activityData.category,
            estimatedCost: costNum,
            note: activityData.note
          });
        } else {
          savedDetailFromServer = await itineraryApi.addItineraryDetail(itineraryDbId, {
            dayNumber: targetDayNumber,
            startTime: timeFormatted,
            locationName: activityData.title,
            locationAddress: activityData.address,
            category: activityData.category,
            estimatedCost: costNum,
            note: activityData.note
          });
        }
      }
    } catch (e) {
      toast.showError(e?.response?.data?.message || e?.message || 'Không thể lưu điểm dừng vào cơ sở dữ liệu!');
      return;
    }

    let updatedDays;
    if (editingActivityId) {
      updatedDays = currentDays.map(d => {
        const dNum = d.dayNumber || 1;
        if (dNum === targetDayNumber) {
          const nextActivities = (d.activities || []).map(act => {
            if (act.id === editingActivityId || act.title === editingActivityId) {
              const persistedId = toDbId(savedDetailFromServer?.id) || toDbId(act.id);
              return { ...act, ...activityData, ...(persistedId ? { id: persistedId } : {}) };
            }
            return act;
          });
          return {
            ...d,
            activities: sortActivitiesByTime(nextActivities)
          };
        }
        return d;
      });
      toast.showSuccess(`Đã cập nhật hoạt động "${activityData.title}"! 🎉`);
    } else {
      const createdActivity = {
        ...activityData,
        id: toDbId(savedDetailFromServer?.id) || savedDetailFromServer?.id || Date.now(),
      };
      updatedDays = currentDays.map(d => {
        const dNum = d.dayNumber || 1;
        if (dNum === targetDayNumber) {
          return {
            ...d,
            activities: sortActivitiesByTime([...(d.activities || []), createdActivity])
          };
        }
        return d;
      });
      toast.showSuccess(`Đã thêm "${createdActivity.title}" vào Ngày ${targetDayNumber}! 🎉`);
    }

    setCurrentDays(updatedDays);
    handleCancelActivityForm();

    const updatedItin = {
      ...itinerary,
      days: updatedDays,
      placesCount: updatedDays.reduce((acc, d) => acc + (d.activities?.length || 0), 0)
    };
    onUpdate?.(updatedItin);
  };

  // Xóa hoạt động khỏi ngày
  const handleDeleteActivity = async (targetDayNumber, actIndex, activity) => {
    const prevDays = currentDays;
    const updatedDays = currentDays.map(d => {
      const dNum = d.dayNumber || 1;
      if (dNum === targetDayNumber) {
        return {
          ...d,
          activities: (d.activities || []).filter((_, idx) => idx !== actIndex)
        };
      }
      return d;
    });

    setCurrentDays(updatedDays);
    const updatedItin = {
      ...itinerary,
      days: updatedDays,
      placesCount: updatedDays.reduce((acc, d) => acc + (d.activities?.length || 0), 0)
    };
    onUpdate?.(updatedItin);

    // Đồng bộ xóa lên backend nếu activity có ID số trên DB
    const detailDbId = Number(activity?.id);
    try {
      if (activity?.id && Number.isFinite(detailDbId) && detailDbId > 0 && !String(itinerary?.id || '').startsWith('itin-')) {
        await itineraryApi.deleteItineraryDetail(detailDbId);
      }
      toast.showSuccess(`Đã xóa hoạt động "${activity.title}".`);
    } catch (e) {
      setCurrentDays(prevDays);
      onUpdate?.(itinerary);
      toast.showError(e?.response?.data?.message || e?.message || 'Không thể xóa hoạt động khỏi cơ sở dữ liệu!');
    }
  };

  // Di chuyển thứ tự hoạt động trong ngày (Lên / Xuống)
  const handleMoveActivity = async (targetDayNumber, actIndex, direction) => {
    const prevDays = currentDays;
    let reorderPayload = [];
    const updatedDays = currentDays.map(d => {
      const dNum = d.dayNumber || 1;
      if (dNum === targetDayNumber) {
        const activities = [...(d.activities || [])];
        const targetIndex = actIndex + direction;
        if (targetIndex < 0 || targetIndex >= activities.length) return d;

        // Hoán đổi 2 vị trí
        const temp = activities[actIndex];
        activities[actIndex] = activities[targetIndex];
        activities[targetIndex] = temp;

        // Chuẩn bị payload reorder cho backend
        activities.forEach((act, idx) => {
          const actDbId = Number(act.id);
          if (act.id && Number.isFinite(actDbId) && actDbId > 0) {
            reorderPayload.push({
              detailId: actDbId,
              visitOrder: idx + 1,
              dayNumber: targetDayNumber
            });
          }
        });

        return {
          ...d,
          activities
        };
      }
      return d;
    });

    setCurrentDays(updatedDays);
    const updatedItin = {
      ...itinerary,
      days: updatedDays
    };
    onUpdate?.(updatedItin);

    // Đồng bộ lên backend nếu lịch trình có id số trên DB
    const itineraryDbId = Number(itinerary?.id);
    try {
      if (itinerary?.id && Number.isFinite(itineraryDbId) && itineraryDbId > 0 && !String(itinerary.id).startsWith('itin-') && reorderPayload.length > 0) {
        await itineraryApi.reorderItineraryDetails(itineraryDbId, reorderPayload);
      }
      toast.showSuccess(direction < 0 ? 'Đã di chuyển hoạt động lên trên 🔼' : 'Đã di chuyển hoạt động xuống dưới 🔽');
    } catch (e) {
      setCurrentDays(prevDays);
      onUpdate?.(itinerary);
      toast.showError(e?.response?.data?.message || e?.message || 'Không thể lưu thứ tự hoạt động mới!');
    }
  };

  // Chuẩn hóa tên điểm đến viết hoa lịch sự
  const formatDestination = (str) => {
    if (!str) return 'Việt Nam';
    return str
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  };

  const destinationName = formatDestination(itinerary?.destination || 'Điểm Đến');

  // Tải địa điểm trong CSDL theo thành phố để đối chiếu tọa độ nếu trùng khớp tên
  useEffect(() => {
    let cancelled = false;
    const loadCityPlaces = async () => {
      try {
        const city = String(itinerary?.destination || '').replace(/,\s*Việt Nam\s*$/i, '').split(/[-–,&]/)[0].trim();
        if (!city) return;
        const res = await placeApi.getPlaces({ city });
        const list = Array.isArray(res) ? res : (res?.data || res?.content || []);
        if (!cancelled && Array.isArray(list)) {
          setCityDbPlaces(list);
        }
      } catch {
        // ignore
      }
    };
    loadCityPlaces();
    return () => { cancelled = true; };
  }, [itinerary?.destination]);

  const mergedDbPlaces = useMemo(() => {
    const map = new Map();
    [...(cityDbPlaces || []), ...(dbPlaces || [])].forEach((p) => {
      if (p?.id != null) map.set(String(p.id), p);
    });
    return Array.from(map.values());
  }, [cityDbPlaces, dbPlaces]);
  const baseCoords = useMemo(
    () => getDestinationCoordinates(itinerary?.destination, itinerary?.details || itinerary?.activities),
    [itinerary?.destination, itinerary?.details, itinerary?.activities]
  );

  const handleShare = () => {
    if (!isLoggedIn) {
      setAuthMode('login');
      setIsAuthModalOpen(true);
      return;
    }
    setIsShareModalOpen(true);
  };

  // Tính tổng số địa điểm dừng chân
  const totalPlaces = days.reduce((acc, d) => acc + (d.activities?.length || 0), 0);

  // Danh sách hiển thị theo tab (chuẩn hóa theo dayNumber chuẩn 100%)
  const displayedDays = useMemo(() => {
    if (activeTab === 'all') return days;
    const match = days.filter(d => String(d.dayNumber != null ? d.dayNumber : 1) === String(activeTab));
    return match.length > 0 ? match : days;
  }, [days, activeTab]);

  // Danh sách các điểm chưa có tọa độ từ DB/AI/từ điển (không phụ thuộc photonCache để tránh hủy vòng lặp)
  const unresolvedMapStops = useMemo(() => {
    const missing = [];
    displayedDays.forEach((d) => {
      (d.activities || []).forEach((act) => {
        const resolved = resolvePlaceCoordinates(act, destinationName, baseCoords, mergedDbPlaces, {});
        if (!resolved.isExact && resolved.geoKey) {
          missing.push({
            geoKey: resolved.geoKey,
            cleanName: getCleanPlaceName(act.location || act.title) || act.location || act.title,
            address: act.address || ''
          });
        }
      });
    });
    return missing;
  }, [displayedDays, destinationName, baseCoords, mergedDbPlaces]);

  // Tự động geocode các điểm chưa có tọa độ qua Photon để hiển thị đầy đủ tất cả các điểm
  useEffect(() => {
    const toLookup = unresolvedMapStops.filter(
      (item) => !photonCache[item.geoKey] && !photonAttemptedRef.current.has(item.geoKey)
    );
    if (toLookup.length === 0) return;

    toLookup.forEach((item) => photonAttemptedRef.current.add(item.geoKey));
    let cancelled = false;
    setIsRefreshingMap(true);

    const stripCity = (text) => {
      let s = String(text || '').replace(/,?\s*Việt Nam\s*$/i, '').trim();
      const escaped = destinationName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (destinationName) {
        s = s.replace(new RegExp(`,?\\s*${escaped}\\s*$`, 'i'), '').trim();
      }
      return s;
    };

    const run = async () => {
      let nextCache = { ...photonCache };
      let pending = 0;

      for (const item of toLookup) {
        if (cancelled) break;
        const shortName = stripCity(item.cleanName);
        if (!shortName) continue;

        const queries = [
          `${shortName} ${destinationName}`,
          shortName,
          item.address ? stripCity(item.address) : ''
        ].filter(Boolean);

        for (const q of queries) {
          if (cancelled) break;
          try {
            const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=3&lat=${baseCoords.lat}&lon=${baseCoords.lng}`;
            const res = await fetch(url);
            if (res.ok) {
              const data = await res.json();
              const features = Array.isArray(data?.features) ? data.features : [];
              const hit = features.find((f) => {
                const c = f?.geometry?.coordinates;
                return Array.isArray(c) && c.length >= 2 && isReasonableNearDestination(Number(c[1]), Number(c[0]), baseCoords, destinationName);
              });
              if (hit) {
                const [gLng, gLat] = hit.geometry.coordinates.map(Number);
                const props = hit.properties || {};
                const addr = [props.name, props.street, props.district || props.city].filter(Boolean).join(', ');
                nextCache[item.geoKey] = { lat: gLat, lng: gLng, address: addr || item.address };
                pending++;
                break;
              }
            }
          } catch {
            // ignore network error
          }
          await new Promise((r) => setTimeout(r, 120));
        }

        if (!cancelled && pending >= 3) {
          try { localStorage.setItem('wayfare_geo_cache_v1', JSON.stringify(nextCache)); } catch {}
          setPhotonCache({ ...nextCache });
          pending = 0;
        }
      }

      if (!cancelled) {
        if (pending > 0) {
          try { localStorage.setItem('wayfare_geo_cache_v1', JSON.stringify(nextCache)); } catch {}
          setPhotonCache({ ...nextCache });
        }
        setIsRefreshingMap(false);
      }
    };

    run();
    return () => {
      cancelled = true;
      setIsRefreshingMap(false);
    };
  }, [unresolvedMapStops, baseCoords, destinationName, mapSyncTick]);

  const handleRefreshMapMarkers = () => {
    photonAttemptedRef.current.clear();
    setSelectedMapPoint(null);
    setMapSyncTick((v) => v + 1);
    toast.showSuccess('Đã cập nhật lại STT và vị trí các điểm trên bản đồ!');
  };

  const mapPoints = useMemo(() => {
    const points = [];
    let pointCount = 0;

    const sourceDays = displayedDays;

    sourceDays.forEach((d, dayIndex) => {
      (d.activities || []).forEach((act, actIndex) => {
        pointCount++;
        const resolved = resolvePlaceCoordinates(act, destinationName, baseCoords, mergedDbPlaces, photonCache);
        const cleanName = getCleanPlaceName(act.location || act.title);

        points.push({
          id: `pt-${dayIndex}-${actIndex}`,
          number: pointCount,
          title: act.title,
          cleanName: cleanName || act.title,
          location: act.location || cleanName || act.title,
          address: act.address || (resolved.matchedAddress ? resolved.matchedAddress : `${destinationName}, Việt Nam`),
          time: act.time,
          lat: resolved.lat ?? baseCoords.lat,
          lng: resolved.lng ?? baseCoords.lng,
          isExact: resolved.isExact,
          category: act.category,
          dayNumber: d.dayNumber || dayIndex + 1
        });
      });
    });

    // Tách nhẹ nếu có 2 điểm trùng tọa độ để luôn thấy rõ từng số thứ tự trên bản đồ mini
    const coordSeen = new Map();
    points.forEach((pt, idx) => {
      const key = `${pt.lat.toFixed(4)},${pt.lng.toFixed(4)}`;
      if (coordSeen.has(key)) {
        const count = coordSeen.get(key);
        coordSeen.set(key, count + 1);
        const angle = ((count * 72) + (idx * 25)) * (Math.PI / 180);
        const dist = pt.isExact ? 0.00018 : 0.0018;
        pt.lat = Number((pt.lat + Math.sin(angle) * dist).toFixed(6));
        pt.lng = Number((pt.lng + Math.cos(angle) * dist).toFixed(6));
      } else {
        coordSeen.set(key, 1);
      }
    });

    return points;
  }, [days, activeTab, baseCoords, destinationName, mergedDbPlaces, photonCache]);

  const polylinePositions = useMemo(() => {
    return mapPoints.map(p => [p.lat, p.lng]);
  }, [mapPoints]);

  // Tính tổng quãng đường di chuyển dự kiến giữa các trạm dừng (Haversine km)
  const totalRouteDistanceKm = useMemo(() => {
    if (polylinePositions.length < 2) return 0;
    let totalKm = 0;
    for (let i = 0; i < polylinePositions.length - 1; i++) {
      const [lat1, lng1] = polylinePositions[i];
      const [lat2, lng2] = polylinePositions[i + 1];
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLng = ((lng2 - lng1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      totalKm += R * c;
    }
    return Math.round(totalKm * 10) / 10;
  }, [polylinePositions]);

  // Thời gian di chuyển dự kiến (trung bình 35 km/h đường cảnh quan du lịch)
  const estimatedTravelMinutes = useMemo(() => {
    if (totalRouteDistanceKm <= 0) return 0;
    return Math.max(15, Math.round((totalRouteDistanceKm / 35) * 60));
  }, [totalRouteDistanceKm]);

  // Cấu hình lớp bản đồ tương tác
  const tileLayerConfig = useMemo(() => {
    switch (mapLayer) {
      case 'satellite':
        return {
          url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          attribution: '&copy; Esri &mdash; World Imagery'
        };
      case 'topo':
        return {
          url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
          attribution: '&copy; OpenTopoMap (CC-BY-SA)'
        };
      case 'standard':
      default:
        return {
          url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
          attribution: '&copy; OpenStreetMap contributors'
        };
    }
  }, [mapLayer]);

  if (!itinerary) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 bg-black/45 backdrop-blur-[2px] overflow-y-auto animate-fade-in font-display">
      {/* MODAL CARD CHÍNH - RESPONSIVE TOÀN DIỆN: MOBILE, TABLET & DESKTOP */}
      <div className="wf-modal-panel relative w-full max-w-5xl bg-[#F8F4EC] text-slate-900 rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden flex flex-col h-[96dvh] sm:h-[90vh] max-h-[96dvh] border border-ink-200/90 sm:my-auto">

        <div className="px-5 sm:px-7 pt-5 pb-3.5 bg-white border-b border-ink-200/80 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl font-semibold text-slate-800 tracking-tight leading-snug line-clamp-1">
              {String(itinerary.title || `Hành trình ${destinationName}`).replace(/\s*\(\s*\d+\s*N\s*\d+\s*Đ\s*\)\s*$/i, '').trim()}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5 truncate">
              {destinationName}
              {days.length > 0 ? ` · ${days.length}N${days.length > 1 ? `${days.length - 1}Đ` : ''}` : ''}
            </p>
          </div>

          {/* Action Header Buttons & Close Button */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner && (
              <button
                type="button"
                disabled={isTogglingVisibility}
                onClick={handleToggleVisibility}
                className="h-8 w-8 rounded-lg bg-white hover:bg-clay-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer border border-ink-200"
                title={itinerary?.isPublic !== false ? 'Công khai — bấm để chuyển riêng tư' : 'Riêng tư — bấm để công khai'}
              >
                {itinerary?.isPublic !== false ? <Globe className="w-4 h-4 text-clay-600" /> : <Lock className="w-4 h-4 text-amber-700" />}
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="h-8 px-2.5 rounded-lg bg-white hover:bg-clay-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer border border-ink-200"
                title="Chỉnh sửa toàn bộ chuyến đi"
              >
                <Edit3 className="w-3.5 h-3.5 text-clay-600" />
                <span className="hidden sm:inline">Sửa</span>
              </button>
            )}

            {!adminView && Math.max(Number(itinerary?.participantCount || 0), 1 + effectiveMembers.length) >= 2 && (isOwner || isEditor || isMember) && (
              <button
                type="button"
                onClick={handleOpenItineraryChat}
                disabled={isOpeningChat}
                className="h-8 px-2.5 rounded-lg bg-clay-600 hover:bg-clay-700 text-white text-sm font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
                title="Tạo hoặc mở nhóm chat chuyến đi"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isOpeningChat ? 'Đang mở...' : 'Chat nhóm'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="h-8 px-2.5 rounded-lg bg-white hover:bg-clay-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer border border-ink-200"
              title="Chia sẻ lịch trình"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Chia sẻ</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white hover:bg-clay-50 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-all cursor-pointer border border-ink-200"
              title="Đóng cửa sổ"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* ─── 2.5. THANH TAB CHÍNH (LỊCH TRÌNH | CHI TIÊU | BẠN ĐỒNG HÀNH) ────── */}
        <div className="px-5 sm:px-7 bg-white border-b border-ink-200/80 flex items-center gap-3 sm:gap-4 overflow-x-auto scrollbar-none shrink-0">
          {[
            { id: 'schedule', label: 'Lịch trình' },
            { id: 'expenses', label: 'Chi tiêu' },
            { id: 'members', label: 'Bạn đồng hành' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionTab(tab.id)}
              className={`py-2.5 text-sm sm:text-[15px] font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                sectionTab === tab.id
                  ? 'border-clay-600 text-clay-700'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ─── 3. THANH TAB CHỌN NGÀY (CHỈ HIỆN KHI XEM LỊCH TRÌNH) ────────────── */}
        {sectionTab === 'schedule' && (
        <div className="px-5 sm:px-7 py-2 bg-[#F8F4EC] border-b border-ink-200/70 flex items-center gap-1.5 overflow-x-auto shrink-0 scrollbar-none">
          <button
            type="button"
            onClick={() => {
              setActiveTab('all');
              setSelectedMapPoint(null);
            }}
            className={`px-2.5 py-0.5 rounded-md text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
              activeTab === 'all'
                ? 'bg-clay-600 text-white'
                : 'bg-white text-slate-600 hover:bg-clay-50 border border-ink-200/80'
            }`}
          >
            <span>Tất cả</span>
            <span className={`px-1 rounded text-xs font-bold ${activeTab === 'all' ? 'bg-white/20 text-white' : 'bg-clay-50 text-clay-700'}`}>
              {totalPlaces}
            </span>
          </button>

          {days.map((d, index) => {
            const dayNum = d.dayNumber != null ? d.dayNumber : index + 1;
            const isSelected = activeTab === String(dayNum);
            const count = d.activities?.length || 0;
            return (
              <button
                key={dayNum}
                type="button"
                onClick={() => {
                  setActiveTab(String(dayNum));
                  setSelectedMapPoint(null);
                }}
                className={`px-2.5 py-0.5 rounded-md text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
                  isSelected
                    ? 'bg-clay-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-clay-50 border border-ink-200/80'
                }`}
              >
                <span>Ngày {dayNum}</span>
                <span className={`px-1 rounded text-xs font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-clay-50 text-clay-700'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        )}

        {/* ─── 4. MOBILE / TABLET SEGMENTED SWITCHER (< 1024px) ───────────────── */}
        {sectionTab === 'schedule' && (
        <div className="lg:hidden px-5 sm:px-7 py-2 bg-[#F8F4EC] border-b border-ink-200/70 flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('timeline')}
            className={`flex-1 min-w-0 py-1 px-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mobileTab === 'timeline'
                ? 'bg-white text-slate-800 border border-ink-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListFilter className="w-3.5 h-3.5 text-clay-600 shrink-0" />
            <span className="truncate">Lịch trình</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('map')}
            className={`flex-1 min-w-0 py-1 px-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mobileTab === 'map'
                ? 'bg-white text-slate-800 border border-ink-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5 text-clay-600 shrink-0" />
            <span className="truncate">Bản đồ ({mapPoints.length})</span>
          </button>
        </div>
        )}

        {/* ─── 5. NỘI DUNG TAB CHI TIÊU HOẶC BẠN ĐỒNG HÀNH ─────────────────────── */}
        {sectionTab !== 'schedule' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#F8F4EC]">
            <ItineraryExpensesMembersPanel
              itineraryId={itinerary?.id}
              budgetTotal={itinerary?.totalBudget || itinerary?.budgetTotal || itinerary?.budget || 0}
              isOwner={isOwner}
              creatorName={itinerary?.creatorName || itinerary?.authorName || ''}
              creatorEmail={itinerary?.creatorEmail || ''}
              mode={sectionTab}
            />
          </div>
        ) : (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 bg-[#F8F4EC] items-start">
          
          {/* CỘT TRÁI (7 CỘT): LỊCH TRÌNH CHI TIẾT TỪNG HOẠT ĐỘNG */}
          <div className={`space-y-5 sm:space-y-6 lg:col-span-7 ${mobileTab === 'timeline' ? 'block' : 'hidden lg:block'}`}>
            {displayedDays.map((dayItem, dayIdx) => (
              <div key={dayIdx} className="space-y-2">

                <div className="flex items-center gap-2 pb-1 border-b border-ink-200/80">
                  <span className="w-6 h-6 rounded-md bg-clay-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {dayItem.dayNumber || dayIdx + 1}
                  </span>
                  <h3 className="font-semibold text-base text-slate-800">
                    {dayItem.title || `Ngày ${dayItem.dayNumber || dayIdx + 1}`}
                  </h3>
                </div>

                {hasTimeOrderMismatch(dayItem.activities) && (
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>
                      Khung giờ trong ngày đang bị đảo lộn. Bạn nên chỉnh lại giờ hoặc sắp xếp lại điểm dừng cho hợp lý.
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  {(!dayItem.activities || dayItem.activities.length === 0) ? (
                    <div className="p-6 rounded-2xl bg-white border-2 border-dashed border-slate-200 text-center space-y-2">
                      <div className="w-10 h-10 rounded-2xl bg-clay-50 text-clay-600 flex items-center justify-center mx-auto">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-bold text-slate-700">Chưa có mốc giờ / hoạt động nào trong Ngày {dayItem.dayNumber || dayIdx + 1}</p>
                      {canEditDetails && (
                        <>
                          <p className="text-sm text-slate-400">Bạn có thể tự tay thêm hoạt động và điểm dừng chân bất kỳ lúc nào.</p>
                          {addingDayNumber !== (dayItem.dayNumber || dayIdx + 1) && (
                            <button
                              type="button"
                              onClick={() => {
                                setAddingDayNumber(dayItem.dayNumber || dayIdx + 1);
                                setNewActTime('');
                                setNewActTitle('');
                                setNewActLocation('');
                                setNewActCost('');
                                setNewActNote('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-clay-600 hover:bg-clay-700 text-white font-extrabold text-sm shadow-xs transition-all cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Thêm hoạt động đầu tiên</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    dayItem.activities.map((act, actIdx) => {
                      // Tìm điểm map tương ứng để lấy tọa độ chuẩn
                      const matchedPt = mapPoints.find(p => p.dayNumber === (dayItem.dayNumber || dayIdx + 1) && (p.title === act.title || p.location === act.location));
                      const cleanPlaceName = getCleanPlaceName(act.location || act.title);

                      // Ưu tiên liên kết Google Maps theo tọa độ chính xác hoặc địa danh sạch có thật
                      const mapQueryUrl = matchedPt?.isExact
                        ? `https://www.google.com/maps/search/?api=1&query=${matchedPt.lat},${matchedPt.lng}`
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${cleanPlaceName}, ${act.address || destinationName}`)}`;

                      const isEditingThis =
                        canEditDetails &&
                        editingActivityId &&
                        addingDayNumber === (dayItem.dayNumber || dayIdx + 1) &&
                        (act.id === editingActivityId || act.title === editingActivityId);

                      if (isEditingThis) {
                        return (
                          <React.Fragment key={act.id || actIdx}>
                            {renderActivityForm(dayItem.dayNumber || dayIdx + 1)}
                          </React.Fragment>
                        );
                      }

                      return (
                        <div
                          key={act.id || actIdx}
                          className="bg-white p-2.5 sm:p-3 rounded-xl border border-ink-200/80 space-y-1.5 hover:border-clay-300 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-clay-50 text-clay-800 text-sm font-bold tabular-nums">
                                <Clock className="w-3 h-3 text-clay-600" />
                                <span>{act.time || '08:00'}</span>
                              </span>

                              {act.category && (
                                <span className="text-xs font-medium text-slate-500 bg-ink-100 px-1.5 py-0.5 rounded-md">
                                  {act.category}
                                </span>
                              )}
                            </div>

                            {/* Cụm thao tác lên / xuống / xóa */}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isLoggedIn) {
                                    toast.showInfo('Vui lòng đăng nhập để thêm địa điểm vào lịch trình của bạn!');
                                    setAuthMode('login');
                                    setIsAuthModalOpen(true);
                                    return;
                                  }
                                  fetchItineraries?.();
                                  setAddToTripItem({
                                    id: act.placeId || null,
                                    name: cleanPlaceName || act.title,
                                    address: act.address || (act.location && act.location !== act.title ? act.location : null) || matchedPt?.address || `${destinationName}, Việt Nam`,
                                    category: act.category || 'Tham quan',
                                    ticketPrice: parseInt(String(act.cost || '').replace(/\D/g, ''), 10) || 0,
                                    city: destinationName
                                  });
                                }}
                                className="px-1.5 py-0.5 rounded-md bg-clay-50 hover:bg-clay-100 text-clay-800 border border-clay-200/70 text-sm font-semibold inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                                title="Thêm riêng địa điểm này vào lịch trình của bạn"
                              >
                                <Plus className="w-3 h-3" />
                                <span className="hidden sm:inline">Thêm</span>
                              </button>

                              {canEditDetails && (
                                <>
                                  <button
                                    type="button"
                                    disabled={actIdx === 0}
                                    onClick={() => handleMoveActivity(dayItem.dayNumber || dayIdx + 1, actIdx, -1)}
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      actIdx === 0
                                        ? 'text-slate-200 cursor-not-allowed'
                                        : 'text-slate-400 hover:text-clay-600 hover:bg-clay-50 cursor-pointer'
                                    }`}
                                    title={actIdx === 0 ? 'Điểm đầu tiên trong ngày' : 'Di chuyển lên trên'}
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    disabled={actIdx === dayItem.activities.length - 1}
                                    onClick={() => handleMoveActivity(dayItem.dayNumber || dayIdx + 1, actIdx, 1)}
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      actIdx === dayItem.activities.length - 1
                                        ? 'text-slate-200 cursor-not-allowed'
                                        : 'text-slate-400 hover:text-clay-600 hover:bg-clay-50 cursor-pointer'
                                    }`}
                                    title={actIdx === dayItem.activities.length - 1 ? 'Điểm cuối cùng trong ngày' : 'Di chuyển xuống dưới'}
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleStartEditActivity(dayItem.dayNumber || dayIdx + 1, act)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-clay-600 hover:bg-clay-50 transition-colors cursor-pointer"
                                    title="Chỉnh sửa hoạt động này"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteActivity(dayItem.dayNumber || dayIdx + 1, actIdx, act)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Xóa hoạt động này"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Hàng 2: Tên hoạt động / địa danh */}
                          <h4 className="font-semibold text-base text-slate-800 leading-snug">
                            {act.title}
                          </h4>

                          <div className="flex items-center justify-between gap-2 text-sm text-slate-500">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-clay-600 shrink-0" />
                              <span className="truncate">
                                {act.address || (act.location && act.location !== act.title ? act.location : null) || matchedPt?.address || `${destinationName}, Việt Nam`}
                              </span>
                            </div>

                            <a
                              href={mapQueryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 text-clay-700 hover:text-clay-800 font-medium inline-flex items-center gap-0.5 hover:underline text-sm"
                              title="Xem vị trí trên Google Maps"
                            >
                              <span>Chỉ đường</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>

                          {/* Hàng 4: Ghi chú ngắn */}
                          {act.note && (
                            <p className="text-sm text-slate-500 leading-relaxed">
                              {act.note}
                            </p>
                          )}

                          {/* Hàng 5: Chi phí & Di chuyển */}
                          {(act.cost || act.transit) && (
                            <div className="pt-1 border-t border-ink-100 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
                              {act.cost && (
                                <span>
                                  Chi phí: <strong className="text-slate-800 font-semibold">{act.cost}</strong>
                                </span>
                              )}

                              {act.transit && (
                                <span className="flex items-center gap-1 text-slate-500">
                                  <Car className="w-3.5 h-3.5 text-slate-400" />
                                  <span>{act.transit}</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  {/* Form thêm hoạt động mới inline (chủ sở hữu hoặc EDITOR) */}
                  {canEditDetails && (!editingActivityId && addingDayNumber === (dayItem.dayNumber || dayIdx + 1) ? (
                    renderActivityForm(dayItem.dayNumber || dayIdx + 1)
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingActivityId(null);
                        setAddingDayNumber(dayItem.dayNumber || dayIdx + 1);
                        setNewActTime('');
                        setNewActTitle('');
                        setNewActLocation('');
                        setNewActCost('');
                        setNewActNote('');
                      }}
                      className="w-full py-2 rounded-lg bg-white/70 hover:bg-clay-50 border border-dashed border-clay-300/80 text-clay-800 font-semibold text-sm flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-clay-600" />
                      <span>Thêm hoạt động vào Ngày {dayItem.dayNumber || dayIdx + 1}</span>
                    </button>
                  ))}
                </div>

              </div>
            ))}
          </div>

          {/* CỘT PHẢI (5 CỘT): BẢN ĐỒ TƯƠNG TÁC THẬT 100% & BAO QUÁT LỘ TRÌNH */}
          <div className={`space-y-4 lg:col-span-5 lg:sticky lg:top-0 ${mobileTab === 'map' ? 'block' : 'hidden lg:block'}`}>
            
            {/* 1. BẢN ĐỒ LỘ TRÌNH TƯƠNG TÁC (LEAFLET OPENSTREETMAP THỰC TẾ) */}
            <div className="bg-white p-2.5 sm:p-3 rounded-xl border border-ink-200/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm sm:text-[15px] font-semibold text-slate-800 tracking-tight flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-clay-600 shrink-0" />
                    <span className="truncate">Lộ trình {activeTab === 'all' ? 'Toàn Chuyến' : `Ngày ${activeTab}`}</span>
                  </h4>
                  {totalRouteDistanceKm > 0 && (
                    <p className="text-sm text-slate-500 font-medium mt-0.5 flex items-center gap-1 flex-wrap">
                      <span className="text-clay-700 font-semibold">~{totalRouteDistanceKm} km</span>
                      <span>·</span>
                      <span>~{estimatedTravelMinutes >= 60 ? `${Math.round(estimatedTravelMinutes / 60)} giờ` : `${estimatedTravelMinutes} phút`}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded-md bg-clay-50 text-clay-800 border border-clay-200 text-sm font-semibold">
                    {mapPoints.length} Trạm
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshMapMarkers}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-clay-50 text-slate-600 hover:text-clay-600 text-xs font-bold transition-all cursor-pointer border border-slate-200/60"
                    title="Cập nhật lại STT và vị trí trên bản đồ"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingMap ? 'animate-spin text-clay-600' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMapFullscreen(true)}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-clay-50 text-slate-600 hover:text-clay-600 text-xs font-bold transition-all cursor-pointer border border-slate-200/60"
                    title="Mở rộng bản đồ toàn màn hình"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* KHUNG BẢN ĐỒ LEAFLET THỰC TẾ (RESPONSIVE HEIGHT) */}
              <div className="relative w-full h-[280px] sm:h-[320px] lg:h-64 rounded-lg overflow-hidden border border-ink-200 z-0">
                {/* Bộ nút chuyển đổi lớp bản đồ nổi */}
                <div className="absolute top-2.5 right-2.5 z-1000 flex items-center bg-white/95 backdrop-blur-md p-0.5 rounded-lg border border-slate-200/80 shadow-md text-xs sm:text-sm font-bold">
                  <button
                    type="button"
                    onClick={() => setMapLayer('standard')}
                    className={`px-2 py-1 rounded-lg transition-all cursor-pointer ${
                      mapLayer === 'standard' ? 'bg-clay-600 text-white' : 'text-slate-600 hover:bg-clay-50'
                    }`}
                  >
                    Đường phố
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapLayer('satellite')}
                    className={`px-2 py-1 rounded-lg transition-all cursor-pointer ${
                      mapLayer === 'satellite' ? 'bg-clay-600 text-white' : 'text-slate-600 hover:bg-clay-50'
                    }`}
                  >
                    Vệ tinh
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapLayer('topo')}
                    className={`px-2 py-1 rounded-lg transition-all cursor-pointer ${
                      mapLayer === 'topo' ? 'bg-clay-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Địa hình
                  </button>
                </div>

                <MapContainer
                  center={[baseCoords.lat, baseCoords.lng]}
                  zoom={baseCoords.zoom || 11}
                  scrollWheelZoom={false}
                  className="w-full h-full"
                >
                  <TileLayer
                    url={tileLayerConfig.url}
                    attribution={tileLayerConfig.attribution}
                    maxZoom={19}
                  />

                  {/* Cập nhật camera khi chọn trạm hoặc đổi ngày hoặc đổi tab mobile */}
                  <MapController
                    points={mapPoints}
                    selectedPoint={selectedMapPoint}
                    triggerResize={mobileTab}
                  />

                  {/* Marker ghim số cho từng trạm dừng */}
                  {mapPoints.map((pt) => {
                    const isSelected = selectedMapPoint?.id === pt.id;
                    const googleMapsDirectUrl = pt.isExact
                      ? `https://www.google.com/maps/search/?api=1&query=${pt.lat},${pt.lng}`
                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pt.cleanName}, ${pt.address || destinationName}`)}`;

                    return (
                      <Marker
                        key={pt.id}
                        position={[pt.lat, pt.lng]}
                        icon={createNumberedMarkerIcon(pt.number, isSelected)}
                        eventHandlers={{
                          click: () => setSelectedMapPoint(pt)
                        }}
                      >
                        <Popup>
                          <div className="text-sm space-y-1 p-0.5">
                            <div className="flex items-center gap-1 font-extrabold text-slate-900">
                              <span className="w-4 h-4 rounded-full bg-clay-600 text-white text-sm flex items-center justify-center shrink-0">
                                {pt.number}
                              </span>
                              <span>{pt.location}</span>
                            </div>
                            <p className="text-sm text-slate-600 leading-tight">{pt.address}</p>
                            {pt.time && (
                              <p className="text-sm font-mono text-slate-500">Giờ: {pt.time}</p>
                            )}
                            <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
                              <a
                                href={googleMapsDirectUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-clay-700 hover:underline font-bold inline-flex items-center gap-1"
                              >
                                <span>Mở trên Google Maps</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                              <span className="text-sm text-slate-400 font-mono">
                                {pt.lat.toFixed(3)}, {pt.lng.toFixed(3)}
                              </span>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    );
                  })}
                </MapContainer>
              </div>

              {/* Mẹo điều khiển & Link mở Google Maps toàn tuyến */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 pt-0.5">
                <span>Bấm vào ghim số để xem chi tiết trạm</span>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Điểm du lịch tại ${destinationName}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-clay-700 font-semibold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Ghi chú chuyến đi gọn (nếu có) */}
            {itinerary.aiTipNote ? (
              <div className="p-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-600 flex items-start gap-2">
                <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Ghi chú:</strong> {itinerary.aiTipNote}
                </p>
              </div>
            ) : null}

          </div>

        </div>
        )}

        {/* ─── 6. FOOTER RÕ RÀNG, TINH GỌN, CHUYÊN NGHIỆP ─────────────────────── */}
        <div className="px-5 sm:px-7 py-3 bg-white border-t border-ink-200/80 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 sm:px-4 py-2 rounded-lg bg-white hover:bg-clay-50 text-slate-700 font-semibold text-sm transition-colors cursor-pointer border border-ink-200"
          >
            Đóng
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsExportModalOpen(true)}
              className="px-3 sm:px-4 py-2 rounded-lg bg-clay-600 hover:bg-clay-700 text-white font-semibold text-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất PDF</span>
            </button>
          </div>
        </div>

      </div>

      {/* Modal xuất PDF khi cần */}
      {isExportModalOpen && (
        <ItineraryExportModal
          adminView={adminView}
          itinerary={itinerary}
          onClose={() => setIsExportModalOpen(false)}
        />
      )}

      {isShareModalOpen && (
        <ItineraryShareModal
          itinerary={itinerary}
          onClose={() => setIsShareModalOpen(false)}
        />
      )}

      {/* Chế độ xem Bản đồ Toàn màn hình (Fullscreen Interactive Map) */}
      {isMapFullscreen && (
        <div className="fixed inset-0 z-100 bg-slate-950/95 backdrop-blur-xl flex flex-col p-3 sm:p-5 animate-fade-in">
          {/* Header Bản đồ toàn cảnh */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 text-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-clay-600/30 border border-clay-500/40 text-clay-200 flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm sm:text-base text-white truncate">
                  Bản Đồ Lộ Trình: {itinerary.title || destinationName}
                </h3>
                <p className="text-sm text-slate-400 flex items-center gap-2 mt-0.5">
                  <span className="text-clay-200 font-semibold">{mapPoints.length} trạm dừng</span>
                  {totalRouteDistanceKm > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-emerald-400 font-bold">~{totalRouteDistanceKm} km</span>
                      <span>•</span>
                      <span>~{estimatedTravelMinutes >= 60 ? `${Math.round(estimatedTravelMinutes / 60)} giờ` : `${estimatedTravelMinutes} phút`} di chuyển</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Điều khiển Lớp Bản Đồ & Nút Đóng */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-700 text-sm font-bold">
                <button
                  type="button"
                  onClick={() => setMapLayer('standard')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    mapLayer === 'standard' ? 'bg-clay-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Đường phố
                </button>
                <button
                  type="button"
                  onClick={() => setMapLayer('satellite')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    mapLayer === 'satellite' ? 'bg-clay-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Vệ tinh
                </button>
                <button
                  type="button"
                  onClick={() => setMapLayer('topo')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    mapLayer === 'topo' ? 'bg-clay-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Địa hình
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsMapFullscreen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
              >
                <Minimize2 className="w-4 h-4" />
                <span className="hidden sm:inline">Thu nhỏ</span>
              </button>
            </div>
          </div>

          {/* Khung bản đồ rộng lớn chiếm trọn không gian */}
          <div className="flex-1 w-full rounded-2xl overflow-hidden border border-slate-800 my-3 relative z-0">
            <MapContainer
              center={[baseCoords.lat, baseCoords.lng]}
              zoom={baseCoords.zoom || 12}
              scrollWheelZoom={true}
              className="w-full h-full"
            >
              <TileLayer
                url={tileLayerConfig.url}
                attribution={tileLayerConfig.attribution}
                maxZoom={19}
              />

              <MapController
                points={mapPoints}
                selectedPoint={selectedMapPoint}
                triggerResize={isMapFullscreen}
              />

              {mapPoints.map((pt) => {
                const isSelected = selectedMapPoint?.id === pt.id;
                const googleMapsDirectUrl = pt.isExact
                  ? `https://www.google.com/maps/search/?api=1&query=${pt.lat},${pt.lng}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pt.cleanName}, ${pt.address || destinationName}`)}`;

                return (
                  <Marker
                    key={pt.id}
                    position={[pt.lat, pt.lng]}
                    icon={createNumberedMarkerIcon(pt.number, isSelected)}
                    eventHandlers={{
                      click: () => setSelectedMapPoint(pt)
                    }}
                  >
                    <Popup className="custom-leaflet-popup">
                      <div className="p-1 space-y-1.5 min-w-[200px] text-slate-800">
                        <div className="flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-clay-600 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                            {pt.number}
                          </span>
                          <h5 className="font-extrabold text-sm text-slate-900 leading-tight">
                            {pt.cleanName}
                          </h5>
                        </div>
                        <p className="text-sm text-slate-600 leading-snug">
                          {pt.address || destinationName}
                        </p>
                        <div className="pt-1 flex items-center justify-between border-t border-slate-100">
                          <a
                            href={googleMapsDirectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-clay-700 hover:underline font-bold inline-flex items-center gap-1"
                          >
                            <span>Mở trên Google Maps</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>

          {/* Thanh cuộn ngang các trạm dừng bên dưới để chuyển nhanh */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0 custom-dropdown-scroll">
            {mapPoints.map((pt) => {
              const isSelected = selectedMapPoint?.id === pt.id;
              return (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => setSelectedMapPoint(pt)}
                  className={`px-3 py-1.5 rounded-xl text-sm font-bold shrink-0 flex items-center gap-1.5 transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-clay-600 text-white border-clay-400 shadow-md'
                      : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white/20 text-white text-sm font-black flex items-center justify-center">
                    {pt.number}
                  </span>
                  <span className="truncate max-w-[140px]">{pt.cleanName}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL CHỈNH SỬA TOÀN BỘ CHUYẾN ĐI */}
      <EditItineraryModal
        adminView={adminView}
        itinerary={itinerary}
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={(updated) => {
          if (updated) {
            onUpdate?.(updated);
          }
        }}
      />

      {/* MODAL THÊM RIÊNG 1 ĐỊA ĐIỂM VÀO LỊCH TRÌNH CÁ NHÂN */}
      <AddToTripModal
        adminView={adminView}
        isOpen={Boolean(addToTripItem)}
        onClose={() => setAddToTripItem(null)}
        item={addToTripItem}
        itineraries={(myItineraries || []).filter(
          (m) =>
            !m.creatorEmail ||
            !currentUser?.email ||
            m.creatorEmail.toLowerCase() === currentUser.email.toLowerCase()
        )}
        onAddToTrip={async (payload) => {
          const targetItem = payload.item || addToTripItem;
          try {
            await itineraryApi.addItineraryDetail(
              payload.itinerary.id,
              {
                placeId: targetItem?.id || null,
                locationName: targetItem?.name || 'Điểm dừng chân',
                locationAddress: targetItem?.address || '',
                dayNumber: payload.dayNumber || 1,
                startTime: payload.startTime || '09:00:00',
                category: payload.category || 'Tham quan',
                estimatedCost: Number(payload.estimatedCost) || 0,
                note: payload.note || ''
              },
              currentUser?.email
            );
            await fetchItineraries?.();
            toast.showSuccess(`Đã thêm "${targetItem?.name || 'điểm dừng'}" vào Ngày ${payload.dayNumber} của "${payload.itinerary.title}"!`);
          } catch (err) {
            toast.showError(err?.response?.data?.message || err?.message || 'Không thể thêm điểm dừng vào lịch trình!');
            throw err;
          }
        }}
        onCreateNewTripWithItem={async (maybeItem) => {
          const itemToCreate = maybeItem && typeof maybeItem === 'object' && maybeItem.name ? maybeItem : addToTripItem;
          if (!itemToCreate) return;
          const today = new Date();
          today.setDate(today.getDate() + 1);
          const startStr = today.toISOString().split('T')[0];
          const created = await createManualItinerary(
            {
              title: `Khám phá ${itemToCreate.name}`,
              destination: itemToCreate.city || destinationName || 'Việt Nam',
              startDate: startStr,
              endDate: startStr,
              budgetTotal: 2000000,
              isPublic: true,
              status: 'ACTIVE',
              days: [
                {
                  dayNumber: 1,
                  title: `Ngày 1: ${itemToCreate.name}`,
                  activities: [
                    {
                      time: '08:30',
                      title: itemToCreate.name,
                      location: itemToCreate.name,
                      address: itemToCreate.address || '',
                      category: itemToCreate.category || 'Tham quan',
                      cost: Number(itemToCreate.ticketPrice) || 0,
                      note: `Thêm từ lịch trình tham khảo`
                    }
                  ]
                }
              ]
            },
            currentUser?.email
          );
          await fetchItineraries?.();
          setAddToTripItem(null);
          toast.showSuccess(`Đã tạo lịch trình mới "${created?.title || itemToCreate.name}"!`);
        }}
      />
    </div>,
    document.body
  );
};
