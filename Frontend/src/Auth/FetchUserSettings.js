import { setSettings } from './SettingsSlice.jsx';
import { API_BASE_URL } from '../ApiConfig.js';

export async function FetchUserSettings(dispatch) {
    const foundUserSettingsResponse = await fetch(`${API_BASE_URL}/AHFULuserSettings`, {
        method: "GET",
        credentials: "include",
    });

    if (foundUserSettingsResponse.ok) {
        const settingsJson = await foundUserSettingsResponse.json();
        dispatch(setSettings(settingsJson));
        return settingsJson;
    }

    throw new Error(
        "Failed to fetch settings: " + foundUserSettingsResponse.status,
    );
}