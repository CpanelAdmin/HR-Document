export interface Template {
    changeType: 'general' | 'department' | 'position' | 'salary';
    id: string;
    title: string;
    department: string;
    category: string;
    kind: 'docx' | 'pdf';
    mappings: string;
    availableToEmployees: boolean;
}
