variable "name" {
  description = "Private endpoint name."
  type        = string
}

variable "location" {
  description = "Azure region."
  type        = string
}

variable "resource_group_name" {
  description = "Resource group for the private endpoint."
  type        = string
}

variable "subnet_id" {
  description = "Subnet ID for the private endpoint."
  type        = string
}

variable "target_resource_id" {
  description = "Target resource ID to connect to."
  type        = string
}

variable "subresource_names" {
  description = "Subresource names for the private endpoint."
  type        = list(string)
}

variable "is_manual_connection" {
  description = "Set true for manual approval workflow."
  type        = bool
  default     = false
}

variable "request_message" {
  description = "Optional request message for manual connections."
  type        = string
  default     = null
}

variable "private_service_connection_name" {
  description = "Optional private service connection name override."
  type        = string
  default     = null
}

variable "private_dns_zone_ids" {
  description = "List of private DNS zone IDs to link via a DNS zone group. Leave empty if DNS zone groups are managed externally (e.g. Azure Policy)."
  type        = list(string)
  default     = []
}
