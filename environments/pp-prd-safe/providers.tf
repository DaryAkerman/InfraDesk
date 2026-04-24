terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.38.1"
    }
  }

  backend "azurerm" {}
}

provider "azurerm" {
  subscription_id = "08256d76-55d8-4971-858f-a60f5b37a2d3"
  features {}
}
