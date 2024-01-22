import i18next, { i18n } from 'npm:i18next@23.7.18'
import en from './locales/en.json' with { type: 'json' }

export const i18nInitializer = (lng?: string): i18n => {
	i18next
		.init({
			resources: {
				en: {
					translation: en,
				},
			},
			lng,
			fallbackLng: 'en',
		})

	return i18next
}