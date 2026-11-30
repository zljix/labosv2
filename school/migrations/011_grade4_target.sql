ALTER TABLE class_assignments
    MODIFY target ENUM('micropython', 's3-cpp', 'uno', 'nano', 'plc-lad', 'plc-fbd', 'plc-choice', 'postaja4') NOT NULL;
