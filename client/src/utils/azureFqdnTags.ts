/**
 * Azure Firewall FQDN Tags — pre-defined groups of FQDNs for well-known Microsoft services.
 * These can be used in Application Rule Collections instead of listing individual FQDNs.
 * Source: https://learn.microsoft.com/azure/firewall/fqdn-tags
 */
export const AZURE_FQDN_TAGS: string[] = [
  'AppServiceEnvironment',
  'AzureActiveDirectory',
  'AzureBackup',
  'AzureContainerRegistry',
  'AzureHDInsight',
  'AzureIoT',
  'AzureKubernetesService',
  'AzureMachineLearning',
  'AzureMonitor',
  'AzureOpenAI',
  'AzureSQL',
  'AzureUpdateDelivery',
  'Dynamics365CRMOnline',
  'Dynamics365ForMarketingEmail',
  'HDInsight',
  'MicrosoftActiveProtectionService',
  'MicrosoftContainerRegistry',
  'MicrosoftIntune',
  'MicrosoftManagedDesktop',
  'Office365.Exchange',
  'Office365.SharePoint',
  'Office365.Common',
  'Office365.Skype',
  'Teams',
  'WindowsDiagnostics',
  'WindowsUpdate',
  'WindowsVirtualDesktop',
];
