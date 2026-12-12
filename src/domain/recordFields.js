export const JOB_FIELDS = ['company', 'title', 'sourceUrl', 'region', 'employmentType', 'deadlineKind', 'deadline', 'notes'];
export const jobFields = (value) => Object.fromEntries(JOB_FIELDS.map((key) => [key, value[key]]));
