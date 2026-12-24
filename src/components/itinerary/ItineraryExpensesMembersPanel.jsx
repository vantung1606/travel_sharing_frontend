import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Wallet, Users, Plus, Trash2, UserPlus, Loader2, ArrowRight, LogOut } from 'lucide-react';
import { itineraryApi, chatApi } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { useToast } from '../common/Toast';
import { SelectMenu } from '../common/SelectMenu';

const MEMBER_ROLE_OPTIONS = [
  { value: 'VIEWER', label: 'Chỉ xem (Viewer)' },
  { value: 'EDITOR', label: 'Được sửa (Editor)' },
];

const EXPENSE_CATEGORIES = ['Ăn uống', 'Di chuyển', 'Khách sạn', 'Vé tham quan', 'Mua sắm', 'Khác'];

export const ItineraryExpensesMembersPanel = ({
  itineraryId,
  budgetTotal = 0,
  isOwner = false,
  creatorName = '',
  creatorEmail = '',
  mode = 'expenses' // 'expenses' | 'members'
}) => {
  const { currentUser, fetchItineraries } = useApp();
  const toast = useToast();
  const numericId = Number(itineraryId);
  const isValidId = Number.isFinite(numericId) && numericId > 0;

  const [loading, setLoading] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [members, setMembers] = useState([]);
  const [detailCreator, setDetailCreator] = useState({ id: null, name: '', email: '' });
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');
  const [leavingTrip, setLeavingTrip] = useState(false);

  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('Ăn uống');
  const [expDesc, setExpDesc] = useState('');
  const [submittingExp, setSubmittingExp] = useState(false);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('VIEWER');
  const [submittingMember, setSubmittingMember] = useState(false);
  const [memberSuggestions, setMemberSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchingUsers, setSearchingUsers] = useState(false);

  const loadData = useCallback(async () => {
    if (!isValidId) return;
    setLoading(true);
    try {
      const detail = await itineraryApi.getItineraryById(numericId);
      setExpenses(Array.isArray(detail?.expenses) ? detail.expenses : []);
      setMembers(Array.isArray(detail?.members) ? detail.members : []);
      setDetailCreator({
        id: detail?.creatorId || null,
        name: detail?.creatorName || detail?.authorName || '',
        email: detail?.creatorEmail || ''
      });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isValidId, numericId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Gợi ý tài khoản Wayfare khi gõ email / tên để mời bạn đồng hành
  useEffect(() => {
    if (!isOwner || mode !== 'members') return;
    const kw = memberEmail.trim();
    if (!kw) {
      setMemberSuggestions([]);
      setSearchingUsers(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingUsers(true);
      try {
        const list = await chatApi.getAvailableUsers(kw, currentUser?.email);
        if (cancelled) return;
        const existingEmails = new Set(
          [
            detailCreator.email || creatorEmail || '',
            ...members.map((m) => m.email || ''),
          ]
            .map((e) => String(e).trim().toLowerCase())
            .filter(Boolean)
        );
        const filtered = (Array.isArray(list) ? list : [])
          .filter((u) => u?.email && !existingEmails.has(String(u.email).trim().toLowerCase()))
          .slice(0, 6);
        setMemberSuggestions(filtered);
      } catch {
        if (!cancelled) setMemberSuggestions([]);
      } finally {
        if (!cancelled) setSearchingUsers(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOwner, mode, memberEmail, currentUser?.email, detailCreator.email, creatorEmail, members]);

  if (!isValidId) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">
        Lịch trình chưa được lưu vào cơ sở dữ liệu.
      </div>
    );
  }

  // Deduplicate owner so owner never appears twice (once as Owner and once in members list)
  const rawOwnerEmail = (detailCreator.email || creatorEmail || '').trim().toLowerCase();
  const ownerFromMembers = members.find(
    (m) =>
      String(m.role || '').toUpperCase() === 'OWNER' ||
      (rawOwnerEmail && String(m.email || '').trim().toLowerCase() === rawOwnerEmail)
  );
  const ownerDisplayName = ownerFromMembers?.fullName || detailCreator.name || creatorName || 'Chủ chuyến đi';
  const ownerDisplayEmail = ownerFromMembers?.email || detailCreator.email || creatorEmail || '';
  const ownerEmailKey = ownerDisplayEmail.trim().toLowerCase();

  const companions = [];
  const seenKeys = new Set(ownerEmailKey ? [ownerEmailKey] : []);
  for (const m of members) {
    if (String(m.role || '').toUpperCase() === 'OWNER') continue;
    const key = String(m.email || m.userId || m.id || '').trim().toLowerCase();
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    companions.push(m);
  }

  const actualTotal = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalPeople = 1 + companions.length;
  const perPerson = Math.round(actualTotal / Math.max(1, totalPeople));
  const budgetNum = Number(budgetTotal) || 0;
  const remaining = budgetNum - actualTotal;
  const pct = budgetNum > 0 ? Math.min(100, Math.round((actualTotal / budgetNum) * 100)) : 0;
  const isOver = budgetNum > 0 && actualTotal > budgetNum;

  const isMember = Boolean(
    currentUser &&
      companions.some(
        (m) =>
          (m.email && currentUser.email && m.email.toLowerCase() === currentUser.email.toLowerCase()) ||
          (m.userId != null && currentUser.id != null && String(m.userId) === String(currentUser.id))
      )
  );
  const canLogExpense = isOwner || isMember;

  // Tính toán "Ai cần chuyển cho ai" (chia đều theo người thực chi)
  const settlements = useMemo(() => {
    if (totalPeople <= 1 || actualTotal <= 0) return [];
    const people = [
      {
        key: 'owner',
        userId: ownerFromMembers?.userId || detailCreator.id || null,
        name: ownerDisplayName,
        paid: 0
      },
      ...companions.map((c, idx) => ({
        key: `member-${c.userId || idx}`,
        userId: c.userId || null,
        name: c.fullName || c.email || 'Thành viên',
        paid: 0
      }))
    ];

    for (const exp of expenses) {
      const amt = Number(exp.amount) || 0;
      if (amt <= 0) continue;
      let target = people.find(
        (p) =>
          (p.userId != null && exp.payerId != null && String(p.userId) === String(exp.payerId)) ||
          (exp.payerName && p.name.toLowerCase() === String(exp.payerName).toLowerCase())
      );
      if (!target) target = people[0];
      target.paid += amt;
    }

    const share = actualTotal / people.length;
    const debtors = [];
    const creditors = [];
    for (const p of people) {
      const diff = Math.round(p.paid - share);
      if (diff < -500) debtors.push({ name: p.name, amount: -diff });
      else if (diff > 500) creditors.push({ name: p.name, amount: diff });
    }

    const transfers = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(debtors[i].amount, creditors[j].amount);
      if (pay >= 500) {
        transfers.push({ from: debtors[i].name, to: creditors[j].name, amount: pay });
      }
      debtors[i].amount -= pay;
      creditors[j].amount -= pay;
      if (debtors[i].amount < 500) i++;
      if (creditors[j].amount < 500) j++;
    }
    return transfers;
  }, [totalPeople, actualTotal, expenses, ownerFromMembers?.userId, detailCreator.id, ownerDisplayName, companions]);

  const filteredExpenses = useMemo(() => {
    if (selectedCategoryFilter === 'ALL') return expenses;
    return expenses.filter((e) => (e.category || 'Khác') === selectedCategoryFilter);
  }, [expenses, selectedCategoryFilter]);

  const handleLeaveTrip = async () => {
    if (!currentUser?.id) return;
    setLeavingTrip(true);
    try {
      await itineraryApi.removeMember(numericId, currentUser.id);
      toast.showInfo('Bạn đã rời khỏi chuyến đi này.');
      await fetchItineraries?.();
      await loadData();
    } catch (err) {
      toast.showError(err?.message || 'Không thể rời khỏi chuyến đi.');
    } finally {
      setLeavingTrip(false);
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    const num = Number(String(expAmount).replace(/\D/g, ''));
    if (!num || num <= 0) {
      toast.showError('Vui lòng nhập số tiền hợp lệ.');
      return;
    }
    setSubmittingExp(true);
    try {
      await itineraryApi.addExpense(numericId, {
        amount: num,
        category: expCategory,
        description: expDesc.trim() || expCategory
      });
      setExpAmount('');
      setExpDesc('');
      toast.showSuccess('Đã ghi nhận khoản chi tiêu!');
      await loadData();
    } catch (err) {
      toast.showError(err?.message || 'Không thể thêm chi tiêu.');
    } finally {
      setSubmittingExp(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    try {
      await itineraryApi.deleteExpense(expenseId);
      setExpenses((prev) => prev.filter((item) => item.id !== expenseId));
      toast.showInfo('Đã xóa khoản chi tiêu.');
    } catch (err) {
      toast.showError(err?.message || 'Không thể xóa khoản chi.');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    const email = memberEmail.trim();
    if (!email || !email.includes('@')) {
      toast.showError('Vui lòng nhập email thành viên hợp lệ.');
      return;
    }
    setSubmittingMember(true);
    try {
      await itineraryApi.addMember(numericId, email, memberRole);
      setMemberEmail('');
      toast.showSuccess(`Đã mời ${email} (${memberRole === 'EDITOR' ? 'Được sửa' : 'Chỉ xem'}) tham gia chuyến đi!`);
      await loadData();
    } catch (err) {
      toast.showError(err?.message || 'Không thể mời thành viên.');
    } finally {
      setSubmittingMember(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    try {
      await itineraryApi.removeMember(numericId, userId);
      setMembers((prev) => prev.filter((m) => m.userId !== userId));
      toast.showInfo('Đã xóa thành viên khỏi chuyến đi.');
    } catch (err) {
      toast.showError(err?.message || 'Không thể xóa thành viên.');
    }
  };

  const handleUpdateMemberRole = async (userId, newRole) => {
    try {
      const updated = await itineraryApi.updateMemberRole(numericId, userId, newRole);
      setMembers((prev) => prev.map((m) => (m.userId === userId ? { ...m, role: updated?.role || newRole } : m)));
      toast.showSuccess(`Đã chuyển quyền thành ${newRole === 'EDITOR' ? 'Được sửa (Editor)' : 'Chỉ xem (Viewer)'}!`);
    } catch (err) {
      toast.showError(err?.message || 'Không thể cập nhật quyền thành viên.');
    }
  };

  if (mode === 'members') {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Mời bạn đồng hành */}
        {isOwner && (
          <form onSubmit={handleAddMember} className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs space-y-3">
            <label className="block text-sm font-bold text-slate-800">
              Mời bạn đồng hành qua email
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <input
                  type="email"
                  autoComplete="off"
                  placeholder="Nhập email hoặc tên tài khoản Wayfare..."
                  value={memberEmail}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowSuggestions(false);
                  }}
                  onChange={(e) => {
                    setMemberEmail(e.target.value);
                    setShowSuggestions(true);
                  }}
                  className="w-full min-w-0 h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-clay-500 transition-colors"
                />
                {showSuggestions && memberEmail.trim().length > 0 && (searchingUsers || memberSuggestions.length > 0) && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden max-h-60 overflow-y-auto">
                    {searchingUsers && memberSuggestions.length === 0 ? (
                      <div className="px-3.5 py-2.5 text-xs text-slate-400 flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Đang tìm tài khoản Wayfare...
                      </div>
                    ) : (
                      memberSuggestions.map((u) => {
                        const displayName = u.fullName || u.name || u.email;
                        return (
                          <button
                            key={u.id || u.email}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setMemberEmail(u.email);
                              setShowSuggestions(false);
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-amber-50/70 transition-colors flex items-center gap-2.5 border-b border-slate-100 last:border-0"
                          >
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt={displayName} className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200" />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-clay-100 text-clay-700 text-xs font-bold flex items-center justify-center shrink-0">
                                {String(displayName).charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-800 truncate">{displayName}</div>
                              <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
              <SelectMenu
                value={memberRole}
                onChange={setMemberRole}
                options={MEMBER_ROLE_OPTIONS}
                ariaLabel="Quyền thành viên"
                menuAlign="left"
                buttonClassName="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 w-full sm:w-auto"
              />
              <button
                type="submit"
                disabled={submittingMember}
                className="h-10 px-4 rounded-xl bg-clay-600 hover:bg-clay-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>{submittingMember ? 'Đang mời...' : 'Mời tham gia'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Danh sách thành viên */}
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
          <div className="px-4 py-3 flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-slate-500" />
              <span>Thành viên chuyến đi ({totalPeople})</span>
            </h4>
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
          </div>

          {/* Chủ chuyến đi */}
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                {ownerDisplayName}
              </div>
              {ownerDisplayEmail && (
                <div className="text-sm text-slate-400 truncate">{ownerDisplayEmail}</div>
              )}
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-sm font-bold shrink-0">
              Chủ chuyến đi
            </span>
          </div>

          {/* Bạn đồng hành */}
          {companions.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-slate-400">
              Chưa có bạn đồng hành nào. {isOwner ? 'Nhập email phía trên để mời bạn bè cùng theo dõi và ghi chi tiêu.' : ''}
            </div>
          ) : (
            companions.map((m) => (
              <div key={m.id || m.userId} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">{m.fullName || m.email}</div>
                  <div className="text-sm text-slate-400 truncate">{m.email}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isOwner ? (
                    <SelectMenu
                      value={String(m.role || 'VIEWER').toUpperCase() === 'EDITOR' ? 'EDITOR' : 'VIEWER'}
                      onChange={(val) => handleUpdateMemberRole(m.userId, val)}
                      options={MEMBER_ROLE_OPTIONS}
                      ariaLabel={`Đổi quyền cho ${m.fullName || m.email}`}
                      buttonClassName={`h-8 px-3 rounded-full text-xs font-bold border ${
                        String(m.role || '').toUpperCase() === 'EDITOR'
                          ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100/70'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70'
                      }`}
                    />
                  ) : String(m.role || '').toUpperCase() === 'EDITOR' ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-sm font-semibold">
                      Được sửa (Editor)
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-sm font-semibold">
                      Chỉ xem (Viewer)
                    </span>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.userId)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Xóa thành viên"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!isOwner && currentUser?.id != null && String(m.userId) === String(currentUser.id) && (
                    <button
                      type="button"
                      disabled={leavingTrip}
                      onClick={handleLeaveTrip}
                      className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      title="Rời khỏi chuyến đi"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>{leavingTrip ? '...' : 'Rời chuyến'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // mode === 'expenses'
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* 1. 3 chỉ số cơ bản rõ ràng */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="grid grid-cols-3 gap-3 text-center sm:text-left">
          <div>
            <div className="text-sm text-slate-400 font-medium">Ngân sách dự kiến</div>
            <div className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
              {budgetNum.toLocaleString('vi-VN')}đ
            </div>
          </div>
          <div>
            <div className="text-sm text-slate-400 font-medium">Đã chi thực tế</div>
            <div className={`text-sm sm:text-base font-bold mt-0.5 ${isOver ? 'text-rose-600' : 'text-emerald-700'}`}>
              {actualTotal.toLocaleString('vi-VN')}đ
            </div>
          </div>
          <div>
            <div className="text-sm text-slate-400 font-medium">Chia đều ({totalPeople} người)</div>
            <div className="text-sm sm:text-base font-bold text-sky-700 mt-0.5">
              {perPerson.toLocaleString('vi-VN')}đ/người
            </div>
          </div>
        </div>

        {budgetNum > 0 && (
          <div className="space-y-1">
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isOver ? 'bg-rose-500' : 'bg-emerald-500'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-sm text-slate-500">
              <span>Đã dùng {pct}% ngân sách</span>
              <span className={isOver ? 'text-rose-600 font-semibold' : ''}>
                {isOver
                  ? `Vượt ${Math.abs(remaining).toLocaleString('vi-VN')}đ`
                  : `Còn lại ${remaining.toLocaleString('vi-VN')}đ`}
              </span>
            </div>
          </div>
        )}

        {totalPeople > 1 && actualTotal > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-1.5">
            <div className="text-sm font-bold text-slate-600">Gợi ý thanh toán chia tiền</div>
            {settlements.length === 0 ? (
              <div className="text-sm text-emerald-700 font-medium">
                Mọi người đã đóng góp đều nhau, không cần chuyển thêm.
              </div>
            ) : (
              <div className="space-y-1">
                {settlements.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm bg-slate-50 px-3 py-1.5 rounded-lg">
                    <div className="flex items-center gap-1.5 min-w-0 text-slate-700">
                      <span className="font-semibold truncate">{s.from}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="font-semibold truncate">{s.to}</span>
                    </div>
                    <span className="font-bold text-sky-700 shrink-0 ml-2">
                      {s.amount.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Form ghi khoản chi mới (chủ chuyến đi hoặc bạn đồng hành) */}
      {canLogExpense && (
        <form onSubmit={handleAddExpense} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="text-sm font-bold text-slate-800">Ghi khoản chi mới</div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="number"
              min="1000"
              placeholder="Số tiền (VNĐ)"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-200 text-sm outline-none focus:border-sky-500"
            />
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-200 text-sm outline-none focus:border-sky-500 bg-white"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Mô tả (VD: Ăn tối hải sản)"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-200 text-sm outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={submittingExp}
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{submittingExp ? '...' : 'Ghi'}</span>
            </button>
          </div>
        </form>
      )}

      {/* 3. Danh sách các khoản đã chi */}
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        <div className="px-4 py-3 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-slate-500" />
              <span>Danh sách khoản chi ({filteredExpenses.length})</span>
            </h4>
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />}
          </div>
          {expenses.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {['ALL', ...EXPENSE_CATEGORIES.filter((c) => expenses.some((e) => (e.category || 'Khác') === c))].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                    selectedCategoryFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat === 'ALL' ? 'Tất cả' : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-slate-400">
            Chưa có khoản chi tiêu thực tế nào được ghi nhận.
          </div>
        ) : (
          filteredExpenses.map((exp) => (
            <div key={exp.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {exp.description || exp.category}
                </div>
                <div className="text-sm text-slate-400 mt-0.5">
                  {exp.category} · Người chi: {exp.payerName || 'Thành viên'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-bold text-slate-900">
                  {Number(exp.amount || 0).toLocaleString('vi-VN')}đ
                </span>
                {(isOwner || (currentUser?.id != null && String(exp.payerId) === String(currentUser.id))) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteExpense(exp.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Xóa khoản chi"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
