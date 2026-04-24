output "subnet_ids" {
  description = "Map of subnet keys to subnet IDs."
  value       = { for k, v in azurerm_subnet.this : k => v.id }
}

output "subnet_names" {
  description = "Map of subnet keys to subnet names."
  value       = { for k, v in azurerm_subnet.this : k => v.name }
}

output "nsg_ids" {
  description = "Map of subnet keys to NSG IDs."
  value       = { for k, v in azurerm_network_security_group.this : k => v.id }
}

output "nsg_names" {
  description = "Map of subnet keys to NSG names."
  value       = { for k, v in azurerm_network_security_group.this : k => v.name }
}
