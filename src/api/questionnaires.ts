import { supabase } from '@/lib/supabase'
import type { Tables } from '@/types/database'
import type { Questionnaire, QuestionnaireInput } from '@/types/domain'
import { oneRow, unwrap } from './helpers'

const toQuestionnaire = (r: Tables<'health_questionnaires'>): Questionnaire => ({
  clientId: r.client_id,
  hasAllergies: r.has_allergies,
  allergiesDetails: r.allergies_details,
  takesMedication: r.takes_medication,
  medicationDetails: r.medication_details,
  hasChronicDisease: r.has_chronic_disease,
  chronicDiseaseDetails: r.chronic_disease_details,
  pregnancy: r.pregnancy,
  pregnancyDetails: r.pregnancy_details,
  hasSkinIssues: r.has_skin_issues,
  skinIssuesDetails: r.skin_issues_details,
  additionalInfo: r.additional_info,
  updatedAt: r.updated_at,
  updatedBy: r.updated_by,
})

export async function getQuestionnaire(clientId: string): Promise<Questionnaire | null> {
  const row = unwrap(
    await supabase
      .from('health_questionnaires')
      .select('*')
      .eq('client_id', clientId)
      .maybeSingle(),
  )
  return row ? toQuestionnaire(row) : null
}

export async function saveQuestionnaire(
  clientId: string,
  q: QuestionnaireInput,
): Promise<Questionnaire> {
  // updated_at i updated_by ustawia trigger na podstawie sesji
  const rows = unwrap(
    await supabase
      .from('health_questionnaires')
      .upsert(
        {
          client_id: clientId,
          has_allergies: q.hasAllergies,
          allergies_details: q.allergiesDetails,
          takes_medication: q.takesMedication,
          medication_details: q.medicationDetails,
          has_chronic_disease: q.hasChronicDisease,
          chronic_disease_details: q.chronicDiseaseDetails,
          pregnancy: q.pregnancy,
          pregnancy_details: q.pregnancyDetails,
          has_skin_issues: q.hasSkinIssues,
          skin_issues_details: q.skinIssuesDetails,
          additional_info: q.additionalInfo.trim(),
        },
        { onConflict: 'client_id' },
      )
      .select(),
  )
  return toQuestionnaire(oneRow(rows))
}
