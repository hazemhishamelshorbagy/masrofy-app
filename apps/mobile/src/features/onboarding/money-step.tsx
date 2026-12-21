import type { Account } from '@masrofy/shared';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ListRow } from '@/components/list-row';
import { TextField } from '@/components/text-field';
import { useTranslation } from '@/i18n';
import { money } from '@/lib/format';
import { spacing } from '@/theme';

const SPENDABLE = new Set(['bank', 'cash', 'wallet']);

type Props = {
  accounts: Account[];
  cash: string;
  onCashChange: (text: string) => void;
  cashError?: string;
};

/** No accounts yet → one "money I have now" field. Otherwise list the bank/cash/wallet balances. */
export function MoneyStep({ accounts, cash, onCashChange, cashError }: Props) {
  const { t } = useTranslation();
  const spendable = accounts.filter((a) => SPENDABLE.has(a.type));

  if (accounts.length === 0) {
    return (
      <View style={styles.box}>
        <AppText color="textMuted">{t('onboarding.moneyBodyNoAccounts')}</AppText>
        <TextField
          label={t('onboarding.cashAmount')}
          value={cash}
          onChangeText={onCashChange}
          keyboardType="decimal-pad"
          placeholder="0"
          error={cashError}
        />
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <AppText color="textMuted">{t('onboarding.moneyBodyAccounts')}</AppText>
      {spendable.map((a) => (
        <ListRow key={a.id} icon="wallet" title={a.name} value={money(a.balanceMinor, a.currency)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: spacing(3) } });
