variable "baseline" {
  description = "Baseline object containing enforced location and canonical tags."
  type = object({
    location = string
    tags     = map(string)
  })
}

variable "resource_group_name" {
  description = "Resource group for NSGs."
  type        = string
}

variable "vnet_name" {
  description = "Existing virtual network name."
  type        = string
}

variable "vnet_resource_group_name" {
  description = "Resource group containing the virtual network."
  type        = string
}

variable "route_table_name" {
  description = "Existing route table name to associate to all subnets."
  type        = string
}

variable "route_table_resource_group_name" {
  description = "Resource group containing the route table. Defaults to the VNet resource group when null."
  type        = string
  default     = null
}

variable "additional_tags" {
  description = "Optional extra tags merged onto the baseline set."
  type        = map(string)
  default     = {}
}

variable "nsg_name_prefix" {
  description = "Prefix used when deriving NSG names."
  type        = string
  default     = "nsg"
}

variable "subnets" {
  description = "Map of subnet definitions keyed by logical name."
  type = map(object({
    name                        = optional(string)
    address_prefixes            = list(string)
    service_endpoints           = optional(list(string), [])
    private_endpoint_network_policies = optional(string, "Enabled")
    delegation = optional(object({
      name = string
      service_delegation = object({
        name    = string
        actions = list(string)
      })
    }))
    delegations = optional(list(object({
      name = string
      service_delegation = object({
        name    = string
        actions = list(string)
      })
    })), [])
    nsg_name                    = optional(string)
    base_outbound_rule_priority = optional(number, 110)
    inbound_rules = optional(list(object({
      name                         = string
      priority                     = number
      source_address_prefix        = optional(string)
      source_address_prefixes      = optional(list(string))
      destination_address_prefix   = optional(string)
      destination_address_prefixes = optional(list(string))
      source_port_range            = optional(string)
      source_port_ranges           = optional(list(string))
      destination_port_range       = optional(string)
      destination_port_ranges      = optional(list(string))
      access                       = optional(string, "Allow")
      protocol                     = optional(string, "Tcp")
      description                  = optional(string)
    })), [])
  }))
}
