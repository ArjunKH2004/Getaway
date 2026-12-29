/**
 * Background location task. MUST be defined at module scope and imported from the root
 * layout so it's registered before the OS wakes the app in the background.
 * Implementation lives in src/features/location/background.ts (Milestone 5).
 */
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { handleLocationTask, LOCATION_TASK } from '../features/location/background';

if (Platform.OS !== 'web') {
  TaskManager.defineTask(LOCATION_TASK, handleLocationTask);
}
