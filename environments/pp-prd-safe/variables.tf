variable "location" {
  type        = string
  description = "Azure region for all resources"
  default     = "israelcentral"
}

variable "environment" {
  type        = string
  description = "Environment name used in resource naming"
}

variable "resource_group_name" {
  type        = string
  description = "Name of the existing resource group"
}

variable "vnet_name" {
  type        = string
  description = "Name of the existing virtual network"
}

variable "webapp_subnet_address_prefix" {
  type        = string
  description = "CIDR address prefix for the App Service VNet integration subnet"
}

variable "pe_subnet_address_prefix" {
  type        = string
  description = "CIDR address prefix for the private endpoints subnet"
}

variable "sku_name" {
  type        = string
  description = "SKU name for the App Service Plans (frontend and backend share the same SKU)"
}

variable "node_env" {
  type        = string
  description = "Value for the NODE_ENV app setting"
  default     = "production"
}

variable "common_tags" {
  type        = map(string)
  description = "Common tags applied to all resources"
  default     = {}
}

# ── Backend App Settings ─────────────────────────────────────────────────────

variable "azure_storage_account_url_dev" {
  type        = string
  description = "Storage account URL for the dev environment"
  sensitive   = true
}

variable "blob_container_name_dev" {
  type        = string
  description = "Blob container name for the dev environment"
}

variable "azure_storage_account_url_pp_prd" {
  type        = string
  description = "Storage account URL for the pp/prd environment"
  sensitive   = true
}

variable "blob_container_name_pp_prd" {
  type        = string
  description = "Blob container name for the pp/prd environment"
}

variable "azure_storage_account_url_pp_prd_safe" {
  type        = string
  description = "Storage account URL for the pp/prd-safe environment"
  sensitive   = true
}

variable "blob_container_name_pp_prd_safe" {
  type        = string
  description = "Blob container name for the pp/prd-safe environment"
}

variable "blob_encryption_password" {
  type        = string
  description = "Password used for blob encryption"
  sensitive   = true
}

variable "policy_dev" {
  type        = string
  description = "Policy value for the dev environment"
}

variable "policy_pp_prd" {
  type        = string
  description = "Policy value for the pp/prd environment"
}

variable "policy_pp_prd_safe" {
  type        = string
  description = "Policy value for the pp/prd-safe environment"
}

variable "azure_devops_pat" {
  type        = string
  description = "Azure DevOps Personal Access Token"
  sensitive   = true
}
