import { Ionicons } from '@expo/vector-icons';

import { BILL_TEMPLATES } from '../../../../../api/src/seed-data/bill-templates';
import { DEFAULT_CATEGORIES } from '../../../../../api/src/seed-data/categories';

/** Every category and bill-template icon from the API seed must exist in the icon font, or the app shows "?". */
describe('seed icons', () => {
  const icons = [...DEFAULT_CATEGORIES, ...BILL_TEMPLATES].map((item) => item.icon);

  it.each(icons)('"%s" exists in Ionicons', (icon) => {
    expect(Object.prototype.hasOwnProperty.call(Ionicons.glyphMap, icon)).toBe(true);
  });
});
