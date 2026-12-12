'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useModal } from '@/contexts/modal-context';
import { useLanguage } from '@/contexts/language-context';

export interface ResidentFormInitial {
  id: string;
  fullName: string;
  phone: string;
  telegram?: string;
  roomId?: string;
  nationalId?: string;
  emergencyContact?: string;
  nationality?: string;
  depositUsd?: number;
  leaseEnd?: string;
}

type ResidentFormContentProps = {
  mode?: 'create' | 'edit';
  residentName?: string;
  resident?: ResidentFormInitial;
};

function addMonthsToToday(months: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return date.toISOString().slice(0, 10);
}

export function ResidentFormContent({
  mode = 'create',
  residentName,
  resident,
}: ResidentFormContentProps) {
  const { closeModal } = useModal();
  const { language } = useLanguage();
  const isKh = language === 'kh';

  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [rooms, setRooms] = useState<
    { id: string; room_number: string; price_usd: number | string | null; status: string | null }[]
  >([]);

  const [fullName, setFullName] = useState(resident?.fullName ?? residentName ?? '');
  const [phone, setPhone] = useState(resident?.phone ?? '');
  const [telegram, setTelegram] = useState(resident?.telegram ?? '');
  const [roomId, setRoomId] = useState(resident?.roomId ?? '');
  const [nationalId, setNationalId] = useState(
    resident?.nationalId && resident.nationalId !== '—' ? resident.nationalId : ''
  );
  const [emergencyContact, setEmergencyContact] = useState(
    resident?.emergencyContact && resident.emergencyContact !== '—' ? resident.emergencyContact : ''
  );
  const [nationality] = useState(resident?.nationality ?? 'Cambodian');
  const [depositUsd, setDepositUsd] = useState(
    resident?.depositUsd !== undefined ? String(resident.depositUsd) : ''
  );
  const [leaseEnd, setLeaseEnd] = useState(resident?.leaseEnd ?? '');

  useEffect(() => {
    fetch('/api/rooms')
      .then((res) => res.json())
      .then((data) => {
        if (!data.success || !Array.isArray(data.rooms)) return;
        const allRooms = data.rooms as {
          id: string;
          room_number: string;
          price_usd: number | string | null;
          status: string | null;
        }[];
        const selectable = allRooms.filter(
          (r) => r.status === 'vacant' || (resident?.roomId && r.id === resident.roomId)
        );
        setRooms(selectable);
        if (!resident?.roomId && selectable.length > 0) {
          setRoomId(selectable[0].id);
        }
      })
      .catch(console.error);
  }, [resident?.roomId]);

  const selectedRoom = rooms.find((r) => r.id === roomId);
  const roomRent = Number(selectedRoom?.price_usd) || 0;
  const maxSuggestedDeposit = roomRent > 0 ? roomRent * 3 : null;
  const depositNum = Number(depositUsd) || 0;
  const depositAboveCap = maxSuggestedDeposit !== null && depositNum > maxSuggestedDeposit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      const isEdit = mode === 'edit' && Boolean(resident?.id);
      const endpoint = isEdit ? `/api/residents/${resident!.id}` : '/api/residents';
      const method = isEdit ? 'PUT' : 'POST';

      const payload: Record<string, unknown> = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        telegram: telegram.trim(),
        roomId: roomId || undefined,
        nationalId: nationalId.trim(),
        emergencyContact: emergencyContact.trim(),
        nationality,
      };
      if (depositUsd !== '') {
        payload.depositUsd = Number(depositUsd);
      }
      if (leaseEnd) {
        payload.leaseEnd = leaseEnd;
      }

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        setErrorMsg(
          data.error ||
            (isKh ? 'មិនអាចរក្សាទុកព័ត៌មានអ្នកជួលបានទេ។' : 'Could not save resident details.')
        );
        return;
      }

      setSaved(true);
      window.dispatchEvent(new Event('resident-updated'));
      window.dispatchEvent(new Event('room-updated'));
      setTimeout(() => {
        closeModal();
      }, 600);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isKh
            ? 'មានបញ្ហាក្នុងការភ្ជាប់ម៉ាស៊ីនមេ។'
            : 'Network error while saving.'
      );
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'create'
      ? isKh
        ? 'ចុះឈ្មោះអ្នកជួលថ្មី'
        : 'Register New Resident'
      : isKh
        ? `កែប្រែព័ត៌មានអ្នកជួល ${resident?.fullName || residentName || ''}`
        : `Edit Resident: ${resident?.fullName || residentName || ''}`;

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div>
        <h3 className="font-bold text-sm text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">
          {isKh
            ? 'បញ្ចូលព័ត៌មានលម្អិតរបស់អ្នកជួល បន្ទប់ ប្រាក់កក់ និងកាលបរិច្ឆេទផុតកំណត់កិច្ចសន្យា'
            : 'Update tenant details, room assignment, security deposit, and lease end date.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
        <div className="space-y-1">
          <label className="font-medium text-foreground">
            {isKh ? 'ឈ្មោះពេញ *' : 'Full Name *'}
          </label>
          <Input
            required
            placeholder={isKh ? 'ឧ. សុក ចាន់' : 'e.g. Sok Chan'}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-10 text-xs rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">
            {isKh ? 'លេខទូរស័ព្ទ *' : 'Phone Number *'}
          </label>
          <Input
            required
            placeholder="012 345 678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-10 text-xs rounded-xl font-mono"
          />
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">
            {isKh ? 'បន្ទប់ស្នាក់នៅ *' : 'Room *'}
          </label>
          <select
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs"
          >
            {rooms.length === 0 ? (
              <option value="">{isKh ? 'គ្មានបន្ទប់ទំនេរ' : 'No vacant rooms'}</option>
            ) : (
              rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.room_number} (${r.price_usd}/{isKh ? 'ខែ' : 'mo'} —{' '}
                  {r.status === 'vacant'
                    ? isKh
                      ? 'ទំនេរ'
                      : 'Vacant'
                    : isKh
                      ? 'បន្ទប់បច្ចុប្បន្ន'
                      : 'Current'}
                  )
                </option>
              ))
            )}
          </select>
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">
            {isKh ? 'គណនីតេឡេក្រាម (Telegram)' : 'Telegram'}
          </label>
          <Input
            placeholder="@sokchan_kh"
            value={telegram}
            onChange={(e) => setTelegram(e.target.value)}
            className="h-10 text-xs rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">
            {isKh ? 'អត្តសញ្ញាណប័ណ្ណ / លិខិតឆ្លងដែន' : 'National ID / Passport'}
          </label>
          <Input
            placeholder="010203040"
            value={nationalId}
            onChange={(e) => setNationalId(e.target.value)}
            className="h-10 text-xs rounded-xl font-mono"
          />
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">
            {isKh ? 'ទំនាក់ទំនងបន្ទាន់ (សាច់ញាតិ)' : 'Emergency Contact'}
          </label>
          <Input
            placeholder={isKh ? '097 111 222 (ម្តាយ)' : '097 111 222 (Mother)'}
            value={emergencyContact}
            onChange={(e) => setEmergencyContact(e.target.value)}
            className="h-10 text-xs rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">
            {isKh ? 'ប្រាក់កក់ ($ USD)' : 'Security Deposit ($ USD)'}
          </label>
          <Input
            type="number"
            min="0"
            step="1"
            placeholder={roomRent > 0 ? String(roomRent) : '65'}
            value={depositUsd}
            onChange={(e) => setDepositUsd(e.target.value)}
            className="h-10 text-xs rounded-xl font-mono"
          />
          {maxSuggestedDeposit !== null && (
            <p className={depositAboveCap ? 'text-[11px] text-amber-600' : 'text-[11px] text-muted-foreground'}>
              {depositAboveCap
                ? isKh
                  ? `លើសកម្រិតណែនាំ ៣ ខែ ($${maxSuggestedDeposit})`
                  : `Above 3-month guideline ($${maxSuggestedDeposit} max)`
                : isKh
                  ? `ណែនាំ៖ ១–២ ខែ (អតិបរមា $${maxSuggestedDeposit})`
                  : `Guideline: 1–2 mo rent (max $${maxSuggestedDeposit})`}
            </p>
          )}
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="font-medium text-foreground">
              {isKh ? 'ថ្ងៃផុតកំណត់កិច្ចសន្យា' : 'Lease End Date'}
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLeaseEnd(addMonthsToToday(6))}
                className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80 text-[10px] font-medium cursor-pointer"
              >
                6m
              </button>
              <button
                type="button"
                onClick={() => setLeaseEnd(addMonthsToToday(12))}
                className="px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80 text-[10px] font-medium cursor-pointer"
              >
                12m
              </button>
            </div>
          </div>
          <Input
            type="date"
            value={leaseEnd}
            onChange={(e) => setLeaseEnd(e.target.value)}
            className="h-10 text-xs rounded-xl font-mono"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 text-xs font-medium">
          {errorMsg}
        </div>
      )}

      {saved && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 text-xs font-medium">
          {mode === 'create'
            ? isKh
              ? '✓ ចុះឈ្មោះអ្នកជួលបានជោគជ័យ!'
              : '✓ Resident registered successfully!'
            : isKh
              ? '✓ បានរក្សាទុកព័ត៌មានអ្នកជួលដោយជោគជ័យ!'
              : '✓ Resident details updated!'}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl text-xs cursor-pointer"
          onClick={closeModal}
        >
          {isKh ? 'បោះបង់' : 'Cancel'}
        </Button>
        <Button
          type="submit"
          disabled={loading}
          className="h-10 rounded-xl text-xs bg-primary text-primary-foreground font-semibold cursor-pointer"
        >
          {loading
            ? isKh
              ? 'កំពុងរក្សាទុក...'
              : 'Saving...'
            : mode === 'create'
              ? isKh
                ? '+ ចុះឈ្មោះអ្នកជួល'
                : '+ Register Resident'
              : isKh
                ? 'រក្សាទុក'
                : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}

export function RoomFormContent() {
  const { closeModal } = useModal();
  const { language } = useLanguage();
  const isKh = language === 'kh';
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState('1');
  const [priceUsd, setPriceUsd] = useState('65');
  const [roomType, setRoomType] = useState('Fan');
  const [status, setStatus] = useState('vacant');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomNumber,
          floor,
          priceUsd,
          roomType,
          status,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        setErrorMsg(data.error || (isKh ? 'មិនអាចបន្ថែមបន្ទប់បានទេ។' : 'Could not create room.'));
        return;
      }
      setSaved(true);
      window.dispatchEvent(new Event('room-updated'));
      setTimeout(() => {
        closeModal();
      }, 600);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div>
        <h3 className="font-bold text-sm text-foreground">
          {isKh ? 'បន្ថែមបន្ទប់ជួលថ្មី' : 'Add New Room'}
        </h3>
        <p className="text-xs text-muted-foreground">
          {isKh
            ? 'កំណត់លេខបន្ទប់ ជាន់ ប្រភេទបន្ទប់ និងតម្លៃជួលប្រចាំខែ'
            : 'Set room number, floor, room type, and monthly rent'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
        <div className="space-y-1">
          <label className="font-medium text-foreground">{isKh ? 'លេខបន្ទប់ *' : 'Room Number *'}</label>
          <Input
            required
            placeholder="106 / A101"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            className="h-10 text-xs rounded-xl"
          />
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">{isKh ? 'ជាន់ទី *' : 'Floor *'}</label>
          <select
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="1">{isKh ? 'ជាន់ផ្ទាល់ដី (E0)' : 'Ground (E0)'}</option>
            <option value="2">{isKh ? 'ជាន់ទី ១ (E1)' : 'Floor 1 (E1)'}</option>
            <option value="3">{isKh ? 'ជាន់ទី ២ (E2)' : 'Floor 2 (E2)'}</option>
            <option value="4">{isKh ? 'ជាន់ទី ៣ (E3)' : 'Floor 3 (E3)'}</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">{isKh ? 'ប្រភេទបន្ទប់' : 'Room Type'}</label>
          <select
            value={roomType}
            onChange={(e) => setRoomType(e.target.value)}
            className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="Fan">{isKh ? 'បន្ទប់កង្ហារ' : 'Fan'}</option>
            <option value="Air-Con">{isKh ? 'បន្ទប់ម៉ាស៊ីនត្រជាក់' : 'Air-Con'}</option>
            <option value="Mezzanine">{isKh ? 'បន្ទប់មានឡៅតឿ' : 'Mezzanine'}</option>
            <option value="Studio">{isKh ? 'បន្ទប់ស្ទូឌីយោ' : 'Studio'}</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">{isKh ? 'ថ្លៃជួលប្រចាំខែ ($/ខែ) *' : 'Monthly Rent ($/mo) *'}</label>
          <Input
            required
            type="number"
            step="0.5"
            placeholder="65"
            value={priceUsd}
            onChange={(e) => setPriceUsd(e.target.value)}
            className="h-10 text-xs rounded-xl font-mono"
          />
        </div>
        <div className="space-y-1">
          <label className="font-medium text-foreground">{isKh ? 'ស្ថានភាពបន្ទប់' : 'Room Status'}</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full h-10 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="vacant">{isKh ? 'បន្ទប់ទំនេរ' : 'Vacant'}</option>
            <option value="occupied">{isKh ? 'មានអ្នកជួល' : 'Occupied'}</option>
          </select>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-600 text-xs font-medium">
          {errorMsg}
        </div>
      )}

      {saved && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 text-xs font-medium">
          {isKh ? '✓ បន្ទប់ជួលត្រូវបានបង្កើតដោយជោគជ័យ!' : '✓ Room created successfully!'}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" className="h-10 rounded-xl text-xs cursor-pointer" onClick={closeModal}>
          {isKh ? 'បោះបង់' : 'Cancel'}
        </Button>
        <Button type="submit" disabled={loading} className="h-10 rounded-xl text-xs bg-primary text-primary-foreground font-semibold cursor-pointer">
          {loading ? (isKh ? 'កំពុងរក្សាទុក...' : 'Saving...') : isKh ? '+ រក្សាទុកបន្ទប់ថ្មី' : '+ Save Room'}
        </Button>
      </div>
    </form>
  );
}

export function DormitoryFormContent() {
  const { closeModal } = useModal();
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(true);
      }}
    >
      <p className="text-sm text-muted-foreground">Create a property profile to connect with rooms, staff, and finance endpoints.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input required placeholder="Property name" />
        <Input required placeholder="Address / City" />
        <Input required type="number" min="1" placeholder="Total rooms" />
        <select className="h-10 rounded-md border border-input bg-background px-3 text-sm">
          <option>Active</option>
          <option>Maintenance</option>
        </select>
        <Input placeholder="Default currency (USD, KHR)" />
        <Input placeholder="Timezone" />
      </div>
      <Textarea placeholder="Property notes, access protocols, and compliance details" />
      {saved && <p className="text-xs text-emerald-600">Property form saved.</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={closeModal}>Cancel</Button>
        <Button type="submit">Save Property</Button>
      </div>
    </form>
  );
}

export function ActionPlaceholderContent({ action, detail }: { action: string; detail: string }) {
  const { closeModal } = useModal();
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-foreground">{action}</p>
      <p className="text-xs text-muted-foreground">{detail}</p>
      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={closeModal} className="rounded-xl text-xs">
          Close
        </Button>
      </div>
    </div>
  );
}
