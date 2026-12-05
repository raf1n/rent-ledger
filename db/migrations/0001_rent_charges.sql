CREATE TABLE `rent_charges` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`unit_id` integer NOT NULL,
	`amount` integer NOT NULL,
	`effective_from` text NOT NULL,
	FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rent_charges_unit_effective_idx` ON `rent_charges` (`unit_id`,`effective_from`);--> statement-breakpoint
INSERT INTO rent_charges (unit_id, amount, effective_from)
SELECT u.id, u.monthly_rent,
       COALESCE((SELECT MIN(substr(t.move_in_date, 1, 7))
                 FROM tenants t WHERE t.unit_id = u.id), '1970-01')
FROM units u;
