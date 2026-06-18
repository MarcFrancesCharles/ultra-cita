import { TouchableOpacity, View, Text, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type Barber = {
  id: string;
  name: string;
  photo_url: string | null;
  bio: string | null;
};

type Props = {
  barber: Barber | null; // null = "Cualquier barbero"
  isSelected: boolean;
  onSelect: (barber: Barber | null) => void;
  isUnavailable?: boolean; // no trabaja ese día
};

export default function BarberCard({ barber, isSelected, onSelect, isUnavailable = false }: Props) {
  const isAny = barber === null;

  function getInitials(name: string) {
    return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  }

  return (
    <TouchableOpacity
      onPress={() => !isUnavailable && onSelect(barber)}
      activeOpacity={isUnavailable ? 1 : 0.8}
      disabled={isUnavailable}
      className={`mr-3 w-28 rounded-3xl border p-3 items-center ${
        isUnavailable
          ? 'bg-[#141414] border-[#1E1E1E] opacity-40'
          : isSelected
          ? 'bg-uc-gold/10 border-uc-gold'
          : 'bg-[#1A1A1A] border-[#2A2A2A]'
      }`}
    >
      {/* Avatar */}
      {isAny ? (
        <View className={`w-14 h-14 rounded-full items-center justify-center mb-2 border-2 ${isSelected ? 'border-uc-gold bg-uc-gold/20' : 'border-[#333333] bg-[#222222]'}`}>
          <Ionicons name="people" size={24} color={isSelected ? '#C5A880' : '#555555'} />
        </View>
      ) : barber?.photo_url ? (
        <Image
          source={{ uri: barber.photo_url }}
          className={`w-14 h-14 rounded-full mb-2 border-2 ${isSelected ? 'border-uc-gold' : 'border-[#333333]'}`}
        />
      ) : (
        <View className={`w-14 h-14 rounded-full items-center justify-center mb-2 border-2 ${isSelected ? 'border-uc-gold bg-uc-gold/20' : 'border-[#333333] bg-[#222222]'}`}>
          <Text className={`text-lg font-black ${isSelected ? 'text-uc-gold' : 'text-[#555555]'}`}>
            {getInitials(barber?.name ?? '')}
          </Text>
        </View>
      )}

      {/* Nombre */}
      <Text
        className={`text-xs font-bold text-center ${isSelected ? 'text-white' : 'text-[#AAAAAA]'}`}
        numberOfLines={2}
      >
        {isAny ? 'Cualquier barbero' : barber?.name}
      </Text>

      {/* Indicador seleccionado */}
      {isSelected && (
        <View className="mt-1.5 w-4 h-4 rounded-full bg-uc-gold items-center justify-center">
          <Ionicons name="checkmark" size={10} color="#111111" />
        </View>
      )}

      {/* Tag no disponible */}
      {isUnavailable && (
        <Text className="text-[10px] text-[#444444] mt-1">No disponible</Text>
      )}
    </TouchableOpacity>
  );
}
