import { TouchableOpacity, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type Service = {
  id: string;
  barbershop_id: string;
  name: string;
  price: number;
  duration_minutes: number;
};

type Props = {
  service: Service;
  isSelected: boolean;
  onSelect: (service: Service) => void;
};

export default function ServiceCard({ service, isSelected, onSelect }: Props) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onSelect(service)}
      className={`flex-row items-center justify-between p-5 rounded-3xl mb-3 border ${
        isSelected
          ? 'bg-uc-gold/10 border-uc-gold'
          : 'bg-[#1A1A1A] border-[#2A2A2A]'
      }`}
    >
      {/* Icono + Datos */}
      <View className="flex-row items-center flex-1">
        <View
          className={`w-12 h-12 rounded-2xl items-center justify-center mr-4 ${
            isSelected ? 'bg-uc-gold' : 'bg-[#222222]'
          }`}
        >
          <Ionicons
            name="cut"
            size={20}
            color={isSelected ? '#111111' : '#C5A880'}
          />
        </View>

        <View className="flex-1">
          <Text
            className={`text-base font-bold mb-1 ${
              isSelected ? 'text-white' : 'text-[#E0E0E0]'
            }`}
            numberOfLines={1}
          >
            {service.name}
          </Text>
          <View className="flex-row items-center">
            <Ionicons name="time-outline" size={13} color="#888888" />
            <Text className="text-[#888888] text-xs ml-1">
              {service.duration_minutes} min
            </Text>
          </View>
        </View>
      </View>

      {/* Precio + Selector */}
      <View className="items-end ml-4">
        <Text className="text-uc-gold font-black text-lg">
          ${service.price.toFixed(2)}
        </Text>
        <View
          className={`w-5 h-5 rounded-full border-2 mt-1 items-center justify-center ${
            isSelected ? 'bg-uc-gold border-uc-gold' : 'border-[#444444]'
          }`}
        >
          {isSelected && (
            <Ionicons name="checkmark" size={12} color="#111111" />
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}
