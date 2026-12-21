import { Screen } from '@/components/screen';
import { OnboardingFlow } from '@/features/onboarding/onboarding-flow';

export default function OnboardingScreen() {
  return (
    <Screen keyboard edges={['top', 'bottom']}>
      <OnboardingFlow />
    </Screen>
  );
}
