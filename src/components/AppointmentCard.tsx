import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type Appointment = {
  id: string;
  booking_date: string;   // "2026-06-20"
  booking_time: string;   // "10:00:00"
  status: 'confirmed' | 'cancelled' | 'pending';
  barbershops: { name: string; address: string } | null;
  services: { name: string; price: number } | null;
};

type Props = {
  appointment: Appointment;
  onCancel?: (id: string) => void;
};

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTH_NAMES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

function formatDate(isoDate: string) {
  // "2026-06-20" → no usar new Date() directo para evitar offset UTC
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAY_NAMES[date.getDay()]} ${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

function formatTime(pgTime: string) {
  const [h, min] = pgTime.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${suffix}`;
}

const STATUS_CONFIG = {
  confirmed: { label: 'Confirmada', color: 'text-uc-gold', bg: 'bg-uc-gold/10', border: 'border-uc-gold/30', icon: 'checkmark-circle' as const },
  pending:   { label: 'Pendiente',  color: 'text-blue-400', bg: 'bg-blue-400/10', border: 'border-blue-400/30', icon: 'time' as const },
  cancelled: { label: 'Cancelada',  color: 'text-[#666666]', bg: 'bg-[#1E1E1E]', border: 'border-[#2A2A2A]', icon: 'close-circle' as const },
};

export default function AppointmentCard({ appointment, onCancel }: Props) {
  const cfg = STATUS_CONFIG[appointment.status];
  const isPast = new Date(appointment.booking_date) < new Date(new Date().toDateString());
  const canCancel = (appointment.status === 'confirmed' || appointment.status === 'pending') && !isPast;

  return (
    <View className="bg-[#1A1A1A] rounded-3xl p-5 mb-4 border border-[#2A2A2A]">

      {/* Header: barbería + badge */}
      <View className="flex-row justify-between items-start mb-4">
        <View className="flex-1 mr-3">
          <Text className="text-white text-base font-black" numberOfLines={1}>
            {appointment.barbershops?.name ?? '—'}
          </Text>
          <Text className="text-[#666666] text-xs mt-0.5" numberOfLines={1}>
            {appointment.barbershops?.address ?? ''}
          </Text>
        </View>
        <View className={`flex-row items-center px-3 py-1.5 rounded-full border ${cfg.bg} ${cfg.border}`}>
          <Ionicons name={cfg.icon} size={12} color={cfg.color.replace('text-', '')} />
          <Text className={`text-xs font-bold ml-1 ${cfg.color}`}>{cfg.label}</Text>
        </View>
      </View>

      {/* Divider */}
      <View className="w-full h-[1px] bg-[#252525] mb-4" />

      {/* Info grid */}
      <View className="flex-row mb-4">
        {/* Fecha */}
        <View className="flex-1">
          <Text className="text-[#555555] text-xs font-medium mb-1 uppercase tracking-wider">Fecha</Text>
          <View className="flex-row items-center">
            <Ionicons name="calendar-outline" size={14} color="#C5A880" />
            <Text className="text-white text-sm font-semibold ml-1.5">
              {formatDate(appointment.booking_date)}
            </Text>
          </View>
        </View>
        {/* Hora */}
        <View className="flex-1">
          <Text className="text-[#555555] text-xs font-medium mb-1 uppercase tracking-wider">Hora</Text>
          <View className="flex-row items-center">
            <Ionicons name="time-outline" size={14} color="#C5A880" />
            <Text className="text-white text-sm font-semibold ml-1.5">
              {formatTime(appointment.booking_time)}
            </Text>
          </View>
        </View>
      </View>

      {/* Servicio + precio */}
      <View className="flex-row justify-between items-center bg-[#141414] rounded-2xl px-4 py-3">
        <View className="flex-row items-center flex-1 mr-3">
          <View className="w-8 h-8 bg-[#1E1E1E] rounded-xl items-center justify-center mr-2.5">
            <Ionicons name="cut" size={15} color="#C5A880" />
          </View>
          <Text className="text-[#CCCCCC] text-sm font-semibold" numberOfLines={1}>
            {appointment.services?.name ?? '—'}
          </Text>
        </View>
        <Text className="text-uc-gold font-black text-base">
          ${(appointment.services?.price ?? 0).toFixed(2)}
        </Text>
      </View>

      {/* Botón cancelar — solo en citas próximas confirmadas */}
      {canCancel && onCancel && (
        <TouchableOpacity
          onPress={() => onCancel(appointment.id)}
          activeOpacity={0.7}
          className="mt-3 flex-row items-center justify-center py-3 rounded-2xl border border-[#2A2A2A]"
        >
          <Ionicons name="close-outline" size={16} color="#666666" />
          <Text className="text-[#666666] text-sm font-semibold ml-1.5">
            Cancelar cita
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
