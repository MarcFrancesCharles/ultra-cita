import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  Modal, FlatList, SafeAreaView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type Country = { flag: string; name: string; code: string };

export const LATAM_COUNTRIES: Country[] = [
  { flag: '🇵🇪', name: 'Perú',                  code: '+51'  },
  { flag: '🇲🇽', name: 'México',                 code: '+52'  },
  { flag: '🇨🇴', name: 'Colombia',               code: '+57'  },
  { flag: '🇦🇷', name: 'Argentina',              code: '+54'  },
  { flag: '🇨🇱', name: 'Chile',                  code: '+56'  },
  { flag: '🇻🇪', name: 'Venezuela',              code: '+58'  },
  { flag: '🇪🇨', name: 'Ecuador',                code: '+593' },
  { flag: '🇧🇴', name: 'Bolivia',                code: '+591' },
  { flag: '🇵🇾', name: 'Paraguay',               code: '+595' },
  { flag: '🇺🇾', name: 'Uruguay',                code: '+598' },
  { flag: '🇨🇷', name: 'Costa Rica',             code: '+506' },
  { flag: '🇬🇹', name: 'Guatemala',              code: '+502' },
  { flag: '🇭🇳', name: 'Honduras',               code: '+504' },
  { flag: '🇸🇻', name: 'El Salvador',            code: '+503' },
  { flag: '🇳🇮', name: 'Nicaragua',              code: '+505' },
  { flag: '🇵🇦', name: 'Panamá',                code: '+507' },
  { flag: '🇩🇴', name: 'República Dominicana',   code: '+1'   },
  { flag: '🇨🇺', name: 'Cuba',                   code: '+53'  },
  { flag: '🇵🇷', name: 'Puerto Rico',            code: '+1787'},
  { flag: '🇪🇸', name: 'España',                 code: '+34'  },
];

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  onChangeCountry?: (country: Country) => void;
  defaultCountry?: Country;
  placeholder?: string;
};

export default function PhoneInput({
  value,
  onChangeText,
  onChangeCountry,
  defaultCountry = LATAM_COUNTRIES[0],
  placeholder = '999 999 999',
}: Props) {
  const [country, setCountry] = useState<Country>(defaultCountry);
  const [showModal, setShowModal] = useState(false);

  function selectCountry(c: Country) {
    setCountry(c);
    onChangeCountry?.(c);
    setShowModal(false);
  }

  return (
    <>
      <View className="flex-row items-center bg-[#1A1A1A] rounded-2xl border border-[#2A2A2A] overflow-hidden">
        {/* Selector de país */}
        <TouchableOpacity
          onPress={() => setShowModal(true)}
          className="flex-row items-center px-4 py-4 border-r border-[#2A2A2A]"
          activeOpacity={0.7}
        >
          <Text style={{ fontSize: 22, lineHeight: 26 }}>{country.flag}</Text>
          <Text className="text-[#888888] text-sm ml-2 font-medium">{country.code}</Text>
          <Ionicons name="chevron-down" size={12} color="#555555" style={{ marginLeft: 4 }} />
        </TouchableOpacity>

        {/* Input número */}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#444444"
          keyboardType="phone-pad"
          className="flex-1 text-white px-4 py-4 text-base"
        />
      </View>

      {/* Modal selector de país */}
      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <View className="flex-1 bg-black/60 justify-end">
          <View
            className="bg-[#111111] rounded-t-3xl"
            style={{ maxHeight: '75%', paddingBottom: Platform.OS === 'ios' ? 34 : 16 }}
          >
            {/* Handle */}
            <View className="items-center pt-3 pb-4">
              <View className="w-10 h-1 bg-[#333333] rounded-full" />
            </View>

            {/* Título */}
            <View className="flex-row items-center justify-between px-6 pb-4 border-b border-[#1A1A1A]">
              <Text className="text-white text-lg font-black">Seleccionar país</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={22} color="#666666" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={LATAM_COUNTRIES}
              keyExtractor={(item, i) => `${item.code}-${i}`}
              renderItem={({ item }) => {
                const selected = item.code === country.code && item.name === country.name;
                return (
                  <TouchableOpacity
                    onPress={() => selectCountry(item)}
                    className={`flex-row items-center px-6 py-4 ${selected ? 'bg-uc-gold/10' : ''}`}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 24, lineHeight: 28 }}>{item.flag}</Text>
                    <Text className={`flex-1 ml-4 text-base ${selected ? 'text-uc-gold font-bold' : 'text-white'}`}>
                      {item.name}
                    </Text>
                    <Text className="text-[#666666] text-sm font-medium">{item.code}</Text>
                    {selected && (
                      <Ionicons name="checkmark" size={18} color="#C5A880" style={{ marginLeft: 8 }} />
                    )}
                  </TouchableOpacity>
                );
              }}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}
