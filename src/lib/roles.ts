import { supabase } from './supabase';

export type UserRole = {
  barbershop_id: string;
  role: 'admin' | 'barber';
  barber_id: string | null;
};

// Obtiene todos los roles del usuario autenticado
export async function getUserRoles(): Promise<UserRole[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('barbershop_roles')
    .select('barbershop_id, role, barber_id')
    .eq('user_id', user.id);

  if (error || !data) return [];
  return data as UserRole[];
}

// Comprueba si el usuario es admin de una barbería específica
export async function isAdminOf(barbershopId: string): Promise<boolean> {
  const roles = await getUserRoles();
  return roles.some(r => r.barbershop_id === barbershopId && r.role === 'admin');
}

// Comprueba si el usuario es barbero en alguna barbería
export async function getBarberProfile(): Promise<{ barber_id: string; barbershop_id: string } | null> {
  const roles = await getUserRoles();
  const barberRole = roles.find(r => r.role === 'barber' && r.barber_id);
  if (!barberRole) return null;
  return {
    barber_id: barberRole.barber_id!,
    barbershop_id: barberRole.barbershop_id,
  };
}
