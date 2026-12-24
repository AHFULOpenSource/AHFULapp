export function getLocalDayRange(selectedDate) {
    const [year, month, day] = selectedDate.split("-").map(Number);
    return {
        start: new Date(year, month - 1, day),
        end: new Date(year, month - 1, day + 1),
    };
}
