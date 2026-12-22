import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { SystemMealReader } from '@/domain/system-meal';

type SystemMealModel = {
  read: SystemMealReader;
  download: () => Promise<'available' | 'downloading' | 'busy' | 'failed' | 'unavailable'>;
};

export const systemMealModel = Platform.OS === 'android'
  ? requireOptionalNativeModule<SystemMealModel>('ShihengMealModel') : null;
