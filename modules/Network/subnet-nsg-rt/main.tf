locals {
  subnets = {
    for key, cfg in var.subnets : key => {
      subnet_name                 = coalesce(try(cfg.name, null), key)
      address_prefixes            = cfg.address_prefixes
      service_endpoints           = try(cfg.service_endpoints, [])
      private_endpoint_network_policies = try(cfg.private_endpoint_network_policies, "Enabled")
      delegations = length(try(cfg.delegations, [])) > 0 ? cfg.delegations : (
        try(cfg.delegation, null) != null ? [cfg.delegation] : []
      )
      nsg_name                    = coalesce(try(cfg.nsg_name, null), "${var.nsg_name_prefix}-${coalesce(try(cfg.name, null), key)}")
      base_outbound_rule_priority = coalesce(try(cfg.base_outbound_rule_priority, null), 110)
      inbound_rules               = try(cfg.inbound_rules, [])
    }
  }

  inbound_rules_flat = {
    for rule in flatten([
      for subnet_key, subnet in local.subnets : [
        for r in subnet.inbound_rules : merge({
          subnet_key = subnet_key
          nsg_name   = subnet.nsg_name
          access     = coalesce(try(r.access, null), "Allow")
          protocol   = coalesce(try(r.protocol, null), "Tcp")
          direction  = "Inbound"
        }, r)
      ]
    ]) : "${rule.subnet_key}-${rule.name}" => rule
  }
}

data "azurerm_route_table" "rt" {
  name                = var.route_table_name
  resource_group_name = coalesce(var.route_table_resource_group_name, var.vnet_resource_group_name)
}

resource "azurerm_network_security_group" "this" {
  for_each            = local.subnets
  name                = each.value.nsg_name
  location            = var.baseline.location
  resource_group_name = var.resource_group_name
  lifecycle {
    ignore_changes = [
      tags
    ]
  }
}

resource "azurerm_network_security_rule" "base_outbound" {
  for_each                    = local.subnets
  name                        = "Allow_All_TCP_Outbound"
  priority                    = each.value.base_outbound_rule_priority
  direction                   = "Outbound"
  access                      = "Allow"
  protocol                    = "Tcp"
  source_port_range           = "*"
  destination_port_range      = "*"
  source_address_prefix       = "*"
  destination_address_prefix  = "*"
  resource_group_name         = var.resource_group_name
  network_security_group_name = azurerm_network_security_group.this[each.key].name
}

resource "azurerm_network_security_rule" "custom_inbound" {
  for_each                    = local.inbound_rules_flat
  name                        = each.value.name
  priority                    = each.value.priority
  direction                   = "Inbound"
  access                      = each.value.access
  protocol                    = each.value.protocol
  resource_group_name         = var.resource_group_name
  network_security_group_name = azurerm_network_security_group.this[each.value.subnet_key].name

  source_port_range            = try(each.value.source_port_range, "*")
  source_port_ranges           = try(each.value.source_port_ranges, null)
  destination_port_range       = try(each.value.destination_port_range, "*")
  destination_port_ranges      = try(each.value.destination_port_ranges, null)
  source_address_prefix        = try(each.value.source_address_prefix, null)
  source_address_prefixes      = try(each.value.source_address_prefixes, null)
  destination_address_prefix   = try(each.value.destination_address_prefix, null)
  destination_address_prefixes = try(each.value.destination_address_prefixes, null)
  description                  = try(each.value.description, null)
}

resource "azurerm_subnet" "this" {
  for_each             = local.subnets
  name                 = each.value.subnet_name
  resource_group_name  = var.vnet_resource_group_name
  virtual_network_name = var.vnet_name
  address_prefixes     = each.value.address_prefixes
  service_endpoints    = each.value.service_endpoints
  private_endpoint_network_policies = each.value.private_endpoint_network_policies
  default_outbound_access_enabled = false

  dynamic "delegation" {
    for_each = each.value.delegations
    content {
      name = delegation.value.name
      service_delegation {
        name    = delegation.value.service_delegation.name
        actions = delegation.value.service_delegation.actions
      }
    }
  }
}

resource "azurerm_subnet_network_security_group_association" "nsg_assoc" {
  for_each                  = azurerm_subnet.this
  subnet_id                 = each.value.id
  network_security_group_id = azurerm_network_security_group.this[each.key].id
}

resource "azurerm_subnet_route_table_association" "rt_assoc" {
  for_each       = azurerm_subnet.this
  subnet_id      = each.value.id
  route_table_id = data.azurerm_route_table.rt.id
}
